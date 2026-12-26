import json
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator


class InputModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


LessonCode = Annotated[str, Field(pattern=r"^[A-Za-z0-9:_-]{1,42}$")]


class PlantStepInput(InputModel):
    """一轮学习中一个环节的累计值。只接收课堂编号，不接收照片、位置或自由文本。"""

    run_id: str = Field(pattern=r"^[0-9a-f]{32}$")
    task_id: str = Field(pattern=r"^(W0[1-4]|[HQC]0[12]|U[0-9]{2,3})$")
    plant_id: LessonCode
    question_id: str = Field(pattern=r"^[A-Z][0-9]{2,3}-[1-3]$")
    accessed_hotspots: list[LessonCode] = Field(max_length=48)
    selected_evidence: list[LessonCode] = Field(max_length=32)
    first_attempt_correct: bool = Field(strict=True)
    attempts: int = Field(ge=1, le=100000, strict=True)
    hints_used: int = Field(ge=0, le=3, strict=True)
    final_correct: bool = Field(strict=True)
    completed: bool = Field(strict=True)
    duration: int = Field(ge=0, le=31536000, strict=True)
    achievement_id: list[Literal["observer", "compare", "verify", "explorer"]] = Field(max_length=4)

    @model_validator(mode="after")
    def coherent(self):
        if self.question_id.split("-")[0] != self.task_id:
            raise ValueError("环节不属于这项任务")
        if self.completed and not self.final_correct:
            raise ValueError("尚未通过当前环节")
        if self.attempts == 1 and self.first_attempt_correct != self.final_correct:
            raise ValueError("首次结果不一致")
        if self.first_attempt_correct and self.attempts != 1:
            raise ValueError("已通过的环节只能回看")
        return self


class ObservationInput(InputModel):
    node_id: str
    fact: str = Field(min_length=1, max_length=4000)
    evidence: str = Field(default="", max_length=4000)
    question: str = Field(default="", max_length=4000)


class FavoriteInput(InputModel):
    resource_id: str


class AnalysisInput(InputModel):
    favorite_id: str
    theme_id: str = "cryptomeria"
    question_id: str = "symptoms"
    observed: str = Field(default="", max_length=4000)
    meaning: str = Field(default="", max_length=4000)
    missing: str = Field(default="", max_length=4000)
    role: Literal["uncertain", "support", "weaken", "background"] = "uncertain"
    scope: str = Field(default="", max_length=4000)
    on_board: bool = False


class ArtifactInput(InputModel):
    theme_id: str = "cryptomeria"
    title: str = Field(min_length=1, max_length=120)
    summary: str = Field(default="", max_length=500)
    content: str = Field(default="", max_length=30000)
    evidence_ids: list[str] = Field(default_factory=list, max_length=50)
    status: Literal["draft", "archived"] = "draft"

    @field_validator("evidence_ids")
    @classmethod
    def unique_evidence(cls, values: list[str]) -> list[str]:
        return list(dict.fromkeys(values))


class ProgressInput(InputModel):
    last_node: str | None = None
    theme_id: str = "cryptomeria"


class ReflectionInput(InputModel):
    text: str = Field(default="", max_length=5000)


class GuideMessage(InputModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class GuideConnectionInput(InputModel):
    api_key: SecretStr | None = Field(default=None, max_length=4096)
    model: str = Field(
        default="ecnu-plus", min_length=1, max_length=100, pattern=r"^[A-Za-z0-9_./:-]+$"
    )


class GuideInput(InputModel):
    question: str = Field(min_length=1, max_length=1200)
    page: str = Field(default="unknown", max_length=80)
    node_id: str | None = None
    theme_id: str = "cryptomeria"
    context: dict | None = None
    history: list[GuideMessage] = Field(default_factory=list, max_length=6)
    data_mode: Literal["service", "local"] = "service"

    @field_validator("context")
    @classmethod
    def bounded_context(cls, value: dict | None):
        if value is not None and len(json.dumps(value, ensure_ascii=False)) > 180000:
            raise ValueError("学习上下文过长")
        return value
