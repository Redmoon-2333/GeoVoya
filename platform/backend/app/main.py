import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Annotated
from urllib.parse import urlparse
from uuid import uuid4

from fastapi import Depends, FastAPI, File, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from starlette.exceptions import HTTPException

from app import accounts
from app.ai_connection import (
    ConnectionFailure,
    available_models,
    chat_completion,
    connection_status,
    effective_connection,
    personal_connection,
)
from app.catalog import (
    CATALOG,
    NODE_IDS,
    QUESTION_IDS,
    RESOURCE_BY_ID,
    THEME_BY_ID,
)
from app.guide import answer_with_context
from app.schemas import (
    AnalysisInput,
    ArtifactInput,
    FavoriteInput,
    GuideConnectionInput,
    GuideInput,
    ObservationInput,
    PlantStepInput,
    ProgressInput,
    ReflectionInput,
)
from app.store import Store

MAX_UPLOAD_BYTES = 10 * 1024 * 1024
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".md", ".txt", ".docx", ".pptx"}


def fail(status: int, message: str, code: str = "invalid_request"):
    raise HTTPException(status, {"code": code, "message": message, "detail": None})


def require_session(request: Request) -> str:
    identity = accounts.current_user(request)
    if not identity:
        fail(401, "请先登录研学账号。", "session_required")
    return "course_account:" + identity["id"]


Owner = Annotated[str, Depends(require_session)]


PLANT_VIEWS = Path(__file__).resolve().parents[2] / ".runtime" / "plant-views"


def create_app(data_dir: Path | None = None) -> FastAPI:
    data_dir = data_dir or Path(
        os.getenv("GEOVR_DATA_DIR", str(Path(__file__).resolve().parent.parent / "data"))
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.store = Store(data_dir / "fieldwork.sqlite3")
        accounts.setup(app.state.store)
        app.state.uploads = data_dir / "uploads"
        app.state.uploads.mkdir(parents=True, exist_ok=True)
        yield

    app = FastAPI(title="天目·寻境 · 本地研学 API", version="0.1.0", lifespan=lifespan)
    app.state.guide_connections = {}
    app.include_router(accounts.router)

    @app.middleware("http")
    async def local_origin(request: Request, call_next):
        if request.method not in {"GET", "HEAD", "OPTIONS"}:
            origin = request.headers.get("origin")
            if origin and (
                (
                    origin != str(request.base_url).rstrip("/")
                    if request.url.path.startswith("/api/v1/auth/")
                    else urlparse(origin).hostname not in {"127.0.0.1", "localhost", "::1"}
                )
                or request.headers.get("sec-fetch-site") == "cross-site"
            ):
                return JSONResponse(
                    {"code": "origin_rejected", "message": "不接受站外写入。", "detail": None},
                    status_code=403,
                )
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers.setdefault("Cache-Control", "no-store")
        return response

    @app.exception_handler(HTTPException)
    async def http_error(_request, error):
        detail = error.detail
        if not isinstance(detail, dict):
            detail = {"code": "not_found", "message": str(detail), "detail": None}
        return JSONResponse(detail, status_code=error.status_code)

    @app.exception_handler(RequestValidationError)
    async def validation_error(_request, _error):
        return JSONResponse(
            {"code": "validation_error", "message": "请检查必填项和文字长度。", "detail": None},
            status_code=422,
        )

    def owned(owner: str, kind: str, record_id: str) -> dict:
        result = app.state.store.get(owner, kind, record_id)
        if result is None:
            fail(404, "未找到这条记录。", "not_found")
        return result

    def check_theme(theme_id: str):
        if theme_id not in THEME_BY_ID or THEME_BY_ID[theme_id]["status"] != "prototype":
            fail(422, "该专题资料尚未开放。")

    def check_artifact(owner: str, data: ArtifactInput):
        check_theme(data.theme_id)
        snapshots = []
        for analysis_id in data.evidence_ids:
            analysis = owned(owner, "analysis", analysis_id)
            if analysis["theme_id"] != data.theme_id or not analysis["on_board"]:
                fail(422, "请选择当前专题论证板中的证据。")
            favorite = owned(owner, "favorite", analysis["favorite_id"])
            resource = RESOURCE_BY_ID[favorite["resource_id"]]
            snapshots.append({"analysis": analysis, "favorite": favorite, "resource": resource})
        if data.status == "archived" and (not data.content or not data.evidence_ids):
            fail(422, "完成归档前，请补充正文并关联至少一条论证板证据。")
        return snapshots

    def feedback(owner: str) -> dict:
        store = app.state.store
        observations = store.list(owner, "observation")
        favorites = store.list(owner, "favorite")
        analyses = store.list(owner, "analysis")
        artifacts = store.list(owner, "artifact")
        board = [item for item in analyses if item["on_board"]]
        steps = [
            {
                "id": "observe",
                "title": "观察与记录",
                "done": bool(observations),
                "description": "保存至少一条对实景的独立观察",
                "href": "/explore",
            },
            {
                "id": "collect",
                "title": "收藏发现",
                "done": bool(favorites),
                "description": "收藏资料并保留原始出处",
                "href": "/archive",
            },
            {
                "id": "analyze",
                "title": "整理证据",
                "done": any(
                    item["observed"] and item["meaning"] and item["missing"] for item in analyses
                ),
                "description": "写清观察、含义和仍需补充的资料",
                "href": "/inquiry?tab=workbench",
            },
            {
                "id": "argue",
                "title": "组织解释",
                "done": bool(board),
                "description": "把分析加入论证板，保留局限",
                "href": "/inquiry?tab=board",
            },
            {
                "id": "create",
                "title": "形成成果",
                "done": any(item["status"] == "archived" for item in artifacts),
                "description": "完成带有证据引用的个人成果",
                "href": "/outcomes",
            },
        ]
        return {
            "steps": steps,
            "counts": {
                "observations": len(observations),
                "favorites": len(favorites),
                "analyses": len(analyses),
                "board": len(board),
                "artifacts": len(artifacts),
            },
            "completed_steps": sum(step["done"] for step in steps),
            "teacher_status": "not_connected",
            "dimensions": [
                {
                    "title": "信息搜集与处理",
                    "status": "已保留来源" if favorites else "等待资料收藏",
                    "note": "收藏保留文件出处与素材版本",
                },
                {
                    "title": "实践观察",
                    "status": "已有观察记录" if observations else "等待独立观察",
                    "note": "写下照片中能直接看到的现象，再列出需要实地核实的问题。",
                },
                {
                    "title": "合作探究",
                    "status": "课堂交流",
                    "note": "请结合小组手记分享你的发现，个人记录不用于评价小组合作。",
                },
                {
                    "title": "分析解释",
                    "status": "已有分析草稿" if board else "等待证据分析",
                    "note": "提示记录是否齐全，科学解释由教师评价",
                },
                {
                    "title": "成果表达",
                    "status": "已有归档成果" if steps[-1]["done"] else "等待成果归档",
                    "note": "正文、证据引用和修订版本分别保留",
                },
            ],
        }

    @app.get("/api/v1/health")
    def health():
        return {"status": "ok", "mode": "local_prototype"}

    @app.post("/api/v1/guide/ask")
    def ask_guide(data: GuideInput, owner: Owner):
        if data.node_id is not None and data.node_id not in NODE_IDS:
            fail(422, "当前观察节点不存在。")
        if data.theme_id not in THEME_BY_ID:
            fail(422, "当前专题不存在。")
        try:
            answer = answer_with_context(
                data,
                app.state.store,
                owner,
                effective_connection(app.state.guide_connections, owner),
            )
        except ConnectionFailure as error:
            fail(error.status, str(error), "ai_connection_failed")
        return {
            **answer,
            "question": data.question,
            "page": data.page,
            "node_id": data.node_id,
            "theme_id": data.theme_id,
        }

    @app.get("/api/v1/guide/config")
    def guide_config(owner: Owner):
        return connection_status(app.state.guide_connections, owner)

    @app.put("/api/v1/guide/config")
    def save_guide_config(data: GuideConnectionInput, owner: Owner):
        try:
            connection = personal_connection(data, app.state.guide_connections.get(owner))
            chat_completion(connection, [{"role": "user", "content": "请仅回复：连接成功。"}])
        except ConnectionFailure as error:
            fail(error.status, str(error), "ai_connection_failed")
        app.state.guide_connections[owner] = connection
        return {
            **connection_status(app.state.guide_connections, owner),
            "message": "连接成功，AI 已启用。",
        }

    @app.delete("/api/v1/guide/config")
    def clear_guide_config(owner: Owner):
        app.state.guide_connections.pop(owner, None)
        return connection_status(app.state.guide_connections, owner)

    @app.post("/api/v1/guide/config/models")
    def guide_models(data: GuideConnectionInput, owner: Owner):
        try:
            connection = personal_connection(data, app.state.guide_connections.get(owner))
            return {"models": available_models(connection)}
        except ConnectionFailure as error:
            fail(error.status, str(error), "ai_connection_failed")

    @app.get("/api/v1/bootstrap")
    def bootstrap(token: Owner):
        store = app.state.store
        return {
            "catalog": {
                **CATALOG,
                "capabilities": {
                    **CATALOG["capabilities"],
                    "generative_ai": effective_connection(app.state.guide_connections, token)
                    is not None,
                },
            },
            "progress": store.get(token, "progress", "current"),
            "observations": store.list(token, "observation"),
            "favorites": store.list(token, "favorite"),
            "analyses": store.list(token, "analysis"),
            "artifacts": store.list(token, "artifact"),
            "reflection": store.get(token, "reflection", "current"),
            "feedback": feedback(token),
        }

    @app.get("/api/v1/plant-views/{picture}")
    def plant_view(picture: str, owner: Owner):
        # 项目全景只在已登录的本地课堂开放，不放进 Vite 的静态资源目录。
        if picture not in {
            "p02", "p06", "p40", "x31", "x32", "x41", "x61", "x75", "x79", "x80",
            "x83", "x84", "x93",
        }:
            fail(404, "没有这份观察材料。")
        source = PLANT_VIEWS / (picture + ".webp")
        if not source.is_file() or source.resolve().parent != PLANT_VIEWS.resolve():
            fail(404, "本机暂时没有这份观察材料。")
        return FileResponse(
            source, media_type="image/webp",
            headers={"Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin"},
        )

    @app.get("/api/v1/plant-steps")
    def plant_steps(owner: Owner):
        return app.state.store.list(owner, "plant_step")

    @app.put("/api/v1/plant-steps")
    def save_plant_step(data: PlantStepInput, owner: Owner, request: Request):
        # 别的标签页可能已切换账号。旧页面的离线记录不能写到新同学名下。
        if request.headers.get("X-Learner") != owner.removeprefix("course_account:"):
            fail(409, "账号已切换，请回到原账号同步。")
        return app.state.store.save_plant_step(owner, data.model_dump())

    @app.put("/api/v1/progress")
    def save_progress(data: ProgressInput, owner: Owner):
        if data.last_node is not None and data.last_node not in NODE_IDS:
            fail(422, "观察素材不存在。")
        check_theme(data.theme_id)
        return app.state.store.save(owner, "progress", data.model_dump(), "current")

    @app.put("/api/v1/observations/{node_id}")
    def save_observation(node_id: str, data: ObservationInput, owner: Owner):
        if node_id not in NODE_IDS or data.node_id != node_id:
            fail(422, "观察素材不存在或关联不一致。")
        return app.state.store.save(owner, "observation", data.model_dump(), node_id)

    @app.post("/api/v1/favorites")
    def save_favorite(data: FavoriteInput, owner: Owner):
        if data.resource_id not in RESOURCE_BY_ID:
            fail(404, "资料不存在。", "not_found")
        existing = app.state.store.get(owner, "favorite", data.resource_id)
        if existing:
            return existing
        resource = RESOURCE_BY_ID[data.resource_id]
        return app.state.store.save(
            owner,
            "favorite",
            {
                "resource_id": data.resource_id,
                "source": resource["source"],
                "source_version": resource["source_version"],
            },
            data.resource_id,
        )

    @app.put("/api/v1/analyses/{favorite_id}")
    def save_analysis(favorite_id: str, data: AnalysisInput, owner: Owner):
        if data.favorite_id != favorite_id:
            fail(422, "收藏关联不一致。")
        owned(owner, "favorite", favorite_id)
        check_theme(data.theme_id)
        if data.question_id not in QUESTION_IDS:
            fail(422, "研究子问题不存在。")
        if data.on_board and not (data.observed and data.meaning and data.missing):
            fail(422, "加入论证板前，请先填写三项分析。")
        return app.state.store.save(owner, "analysis", data.model_dump(), favorite_id)

    @app.post("/api/v1/artifacts", status_code=201)
    def create_artifact(data: ArtifactInput, owner: Owner):
        snapshots = check_artifact(owner, data)
        return app.state.store.save_artifact(
            owner, None, {**data.model_dump(), "evidence_snapshots": snapshots}
        )

    @app.put("/api/v1/artifacts/{artifact_id}")
    def update_artifact(artifact_id: str, data: ArtifactInput, owner: Owner):
        owned(owner, "artifact", artifact_id)
        snapshots = check_artifact(owner, data)
        return app.state.store.save_artifact(
            owner, artifact_id, {**data.model_dump(), "evidence_snapshots": snapshots}
        )

    @app.get("/api/v1/artifacts/{artifact_id}/versions")
    def artifact_versions(artifact_id: str, owner: Owner):
        owned(owner, "artifact", artifact_id)
        return [
            item
            for item in app.state.store.list(owner, "revision")
            if item["artifact_id"] == artifact_id
        ]

    @app.get("/api/v1/artifacts/{artifact_id}/attachments")
    def list_attachments(artifact_id: str, owner: Owner):
        owned(owner, "artifact", artifact_id)
        return [
            item
            for item in app.state.store.list(owner, "attachment")
            if item["artifact_id"] == artifact_id
        ]

    @app.post("/api/v1/artifacts/{artifact_id}/attachments", status_code=201)
    async def upload_attachment(
        artifact_id: str, owner: Owner, file: Annotated[UploadFile, File()]
    ):
        owned(owner, "artifact", artifact_id)
        filename = Path((file.filename or "").replace("\\", "/")).name
        extension = Path(filename).suffix.lower()
        if extension not in ALLOWED_EXTENSIONS or len(filename) > 200:
            fail(422, "请选择 PDF、图片、文本、DOCX 或 PPTX 文件，文件名不超过 200 字。")
        attachment_id = str(uuid4())
        target = app.state.uploads / attachment_id
        total = 0
        try:
            with target.open("wb") as output:
                while chunk := await file.read(1024 * 1024):
                    total += len(chunk)
                    if total > MAX_UPLOAD_BYTES:
                        fail(413, "附件不能超过 10 MB。", "file_too_large")
                    output.write(chunk)
            if total == 0:
                fail(422, "文件内容为空。")
            return app.state.store.save(
                owner,
                "attachment",
                {"artifact_id": artifact_id, "filename": filename, "size": total},
                attachment_id,
            )
        except BaseException:
            target.unlink(missing_ok=True)
            raise
        finally:
            await file.close()

    @app.get("/api/v1/attachments/{attachment_id}")
    def download_attachment(attachment_id: str, owner: Owner):
        attachment = owned(owner, "attachment", attachment_id)
        return FileResponse(
            app.state.uploads / attachment["id"],
            media_type="application/octet-stream",
            filename=attachment["filename"],
        )

    @app.get("/api/v1/artifacts/{artifact_id}/export")
    def export_artifact(artifact_id: str, owner: Owner):
        artifact = owned(owner, "artifact", artifact_id)
        lines = [
            f"# {artifact['title']}",
            "",
            f"专题：{THEME_BY_ID[artifact['theme_id']]['title']}",
            f"版本：{artifact['version']}",
            f"保存时间：{artifact['updated_at']}",
            "",
            artifact["summary"],
            "",
            artifact["content"],
            "",
            "## 证据引用",
        ]
        for snapshot in artifact["evidence_snapshots"]:
            analysis = snapshot["analysis"]
            favorite = snapshot["favorite"]
            resource = snapshot["resource"]
            lines.extend(
                [
                    "",
                    f"### {resource['title']}",
                    f"- 来源：{favorite['source']}",
                    f"- 素材版本：{favorite['source_version']}",
                    f"- 观察：{analysis['observed']}",
                    f"- 含义：{analysis['meaning']}",
                    f"- 待补充：{analysis['missing']}",
                ]
            )
        lines.extend(["", "本页是个人研学成果，未包含教师评价。"])
        return PlainTextResponse(
            "\n".join(lines),
            headers={"Content-Disposition": 'attachment; filename="tianmu-outcome.md"'},
        )

    @app.get("/api/v1/feedback")
    def get_feedback(owner: Owner):
        return feedback(owner)

    @app.put("/api/v1/reflection")
    def save_reflection(data: ReflectionInput, owner: Owner):
        return app.state.store.save(owner, "reflection", data.model_dump(), "current")

    @app.get("/api/v1/report/export")
    def export_report(owner: Owner):
        report = feedback(owner)
        lines = [
            "# 天目·寻境 · 个人研学过程记录",
            "",
            "这份记录汇总了你保存的学习内容，未包含教师评价。",
            "",
        ]
        lines.extend(
            f"- {'已记录' if step['done'] else '待补充'}：{step['title']}"
            for step in report["steps"]
        )
        lines.extend(["", "## 我的观察"])
        for observation in app.state.store.list(owner, "observation"):
            node = next(item for item in CATALOG["nodes"] if item["id"] == observation["node_id"])
            resource = RESOURCE_BY_ID[node["resource_id"]]
            lines.extend(
                [
                    "",
                    f"### {node['title']}",
                    f"来源：{resource['source']}",
                    f"观察：{observation['fact']}",
                    f"依据：{observation['evidence']}",
                    f"疑问：{observation['question']}",
                ]
            )
        reflection = app.state.store.get(owner, "reflection", "current")
        lines.extend(["", "## 我的反思", (reflection or {}).get("text", "")])
        return PlainTextResponse(
            "\n".join(lines),
            headers={"Content-Disposition": 'attachment; filename="tianmu-learning-record.md"'},
        )

    return app


app = create_app()
