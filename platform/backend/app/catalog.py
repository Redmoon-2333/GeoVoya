"""Course content and explicitly provisional local assets."""

import json
from pathlib import Path

PHOTOS = [
    {
        "id": "photo-floor",
        "title": "林下与地表",
        "image": "/media/forest-floor.webp",
        "thumbnail": "/media/forest-floor-thumb.webp",
        "filename": "IMG_20260820_111143.jpg",
        "focus": "先描述画面中可见的植被层次、地表覆盖与倒木。",
    },
    {
        "id": "photo-detail",
        "title": "树干与周边植被",
        "image": "/media/forest-detail.webp",
        "thumbnail": "/media/forest-detail-thumb.webp",
        "filename": "IMG_20260820_122236.jpg",
        "focus": "记录树干表面与周围植物的可见特征，区分观察与解释。",
    },
    {
        "id": "photo-canopy",
        "title": "仰视林冠",
        "image": "/media/forest-canopy.webp",
        "thumbnail": "/media/forest-canopy-thumb.webp",
        "filename": "IMG_20260820_124918.jpg",
        "focus": "观察枝叶与光照。单张照片不用于判断长期变化或确定成因。",
    },
]

NODES = [
    {
        "id": f"sample-{index + 1:02d}",
        "code": f"{index + 1:02d}",
        "title": photo["title"],
        "resource_id": photo["id"],
        "altitude_m": None,
        "latitude": None,
        "longitude": None,
        "panorama_url": None,
        "status": "photo_only",
        "location_status": "照片的具体拍摄位置不详",
    }
    for index, photo in enumerate(PHOTOS)
]

RESOURCES = [
    {
        **photo,
        "kind": "photo",
        "node_id": NODES[index]["id"],
        "source": (
            "团队提供 / 天目山柳杉照片-2026 / 天目山照片-202608 / "
            f"普通照片-ziyao / {photo['filename']}"
        ),
        "source_version": "local-photo-v1",
        "scope": "可据照片描述树形和林下环境。拍摄地点和海拔不详，辨认树种还需对照叶片等细节。",
    }
    for index, photo in enumerate(PHOTOS)
]

PANORAMA_SAMPLES = [
    {
        "id": "panorama-sample-01",
        "title": "天目山林地全景",
        "image": "/media/tianmu-panorama.webp",
        "filename": "CAM_20260818103558_0030_D.JPG",
        "source": "团队提供 / 天目山全景图片-202608 / CAM_001 / CAM_20260818103558_0030_D.JPG",
        "source_version": "local-panorama-v1",
        "scope": (
            "转动视角，比较林下和树冠的光照。"
            "拍摄点不详，不能据此确定海拔、所在植被带或沿途位置。"
        ),
        "status": "technical_sample",
        "hotspots": [
            {
                "id": "canopy",
                "title": "林冠观察",
                "yaw": "32deg",
                "pitch": "8deg",
                "prompt": "观察林冠的层次、疏密和光照，不先判断成因。",
            },
            {
                "id": "trunk",
                "title": "树干观察",
                "yaw": "-42deg",
                "pitch": "-4deg",
                "prompt": "记录树干和周围植被的可见特征，区分事实与推测。",
            },
            {
                "id": "ground",
                "title": "地表观察",
                "yaw": "118deg",
                "pitch": "-18deg",
                "prompt": "留意地表覆盖、倒木和更新情况，并写下需要补充的对照。",
            },
        ],
    }
]

VEGETATION_ZONES = [
    {
        "id": "evergreen-broadleaf",
        "order": 1,
        "title": "常绿阔叶林带",
        "short_title": "常绿阔叶",
        "color": "#4d8a63",
        "node_ids": [],
        "status": "awaiting_content",
        "prompt": "先从群落外貌、叶片类型和林下环境寻找可观察差异。",
        "note": "试着找一找，树冠下还有哪几层植物？仅凭一张照片很难划定林带边界。",
    },
    {
        "id": "evergreen-deciduous-mixed",
        "order": 2,
        "title": "常绿—落叶阔叶混交林带",
        "short_title": "常绿—落叶混交",
        "color": "#7ca36a",
        "node_ids": [],
        "status": "awaiting_content",
        "prompt": "关注群落中常绿与落叶成分的共存，以及过渡性的表现。",
        "note": "留意常绿树和落叶树的比例怎样随高度改变。两种林带之间往往有一段过渡。",
    },
    {
        "id": "deciduous-broadleaf",
        "order": 3,
        "title": "落叶阔叶林带",
        "short_title": "落叶阔叶",
        "color": "#b4a75f",
        "node_ids": [],
        "status": "awaiting_content",
        "prompt": "比较林冠季相、叶片类型和林下光照，记录可核查事实。",
        "note": "同一处林地在夏季和冬季的光照可能不同，比较时先核对拍摄季节。",
    },
    {
        "id": "deciduous-dwarf",
        "order": 4,
        "title": "落叶针叶混交林带",
        "short_title": "落叶针叶混交林",
        "color": "#a8794e",
        "node_ids": [],
        "status": "awaiting_content",
        "prompt": "观察植被高度、风环境线索和群落结构，避免只凭海拔下结论。",
        "note": "部分资料把山顶林地称为“落叶矮林”。比较时先看资料按树木高度还是按树种组成来划分。",
    },
]

GUIDE_PROMPTS = [
    "什么是植被垂直地带性？",
    "我应该怎样观察一张照片？",
    "柳杉衰退可以怎样提出研究问题？",
    "怎样用沙盘比较不同海拔的植被？",
]

KNOWLEDGE_CARDS = [
    {
        "id": "vertical-zonation",
        "title": "垂直地带性",
        "keywords": ["垂直地带性", "带谱", "植被带", "海拔"],
        "answer": (
            "山地中，温度、水分、土壤和坡位等条件会随高度和生境变化，"
            "植被群落也会呈现有规律的垂直分异。带界线通常具有过渡性，"
            "因此研学时应比较群落外貌和环境线索，不把某一海拔值当成唯一判据。"
        ),
        "sources": ["课程知识包·垂直地带性", "《植物地理学野外实习》相关材料"],
    },
    {
        "id": "observe-before-explain",
        "title": "先观察再解释",
        "keywords": ["观察", "照片", "事实", "解释", "证据"],
        "answer": (
            "先写能够直接在画面中核查的事实，再写这些事实可能说明什么，"
            "最后列出还需要的对照或调查。单张照片可以支持可见现象，"
            "不能单独证明长期变化、物种身份或因果关系。"
        ),
        "sources": ["研学方法提示·观察—解释—证据"],
    },
    {
        "id": "cryptomeria-inquiry",
        "title": "柳杉衰退研究路径",
        "keywords": ["柳杉", "衰退", "成因", "病虫害", "土壤", "酸沉降"],
        "answer": (
            "可以从个体和群落的可见现象开始，寻找健康样点或其他对照，"
            "再结合海拔、生境、树龄、土壤 pH、酸沉降和病虫害等资料提出多因素解释。"
            "每一种解释都要写清需要什么证据来支持或削弱，不能由单张图片直接下结论。"
        ),
        "sources": ["柳杉衰退专题问题链", "课程方案·证据分析要求"],
    },
    {
        "id": "sandbox-use",
        "title": "山地沙盘",
        "keywords": ["沙盘", "定位点", "导航", "四个植被带", "带谱"],
        "answer": (
            "在空间探索中打开沙盘，先找山麓和山顶，再比较两处的地形和植被。"
            "要读各林带的海拔范围，请切换到山地剖面，查看相应的海拔标记。"
            "带谱显示的是大致分布，不能用它推算照片的拍摄坐标。"
        ),
        "sources": ["课程资料·山地植被带谱"],
    },
]

KNOWLEDGE_CARDS.extend(json.loads(Path(__file__).with_name("fieldbook.json").read_text("utf-8")))

THEMES = [
    {
        "id": "cryptomeria",
        "title": "柳杉衰退",
        "subtitle": "从现象识别到多因素解释",
        "question": "如何识别可能的衰退现象，哪些证据能检验不同解释？",
        "status": "prototype",
        "resource_ids": [photo["id"] for photo in PHOTOS],
        "questions": [
            {
                "id": "symptoms",
                "title": "识别可见现象",
                "prompt": "照片中具体能看到什么？哪些还需要现场核实？",
            },
            {
                "id": "compare",
                "title": "寻找比较对象",
                "prompt": "要判断差异，需要怎样的健康样点或其他对照？",
            },
            {
                "id": "explain",
                "title": "提出可能解释",
                "prompt": "尝试提出解释，并指出它需要哪些数据支持。",
            },
            {
                "id": "test",
                "title": "检验证据与解释",
                "prompt": "哪些资料支持或削弱解释？资料是否适用于当前地点？",
            },
            {
                "id": "limits",
                "title": "说明局限与建议",
                "prompt": "目前还不能确定什么？下一步优先补充什么？",
            },
        ],
    },
    {
        "id": "bamboo",
        "title": "毛竹扩张",
        "subtitle": "分布变化与群落比较",
        "question": "毛竹分布是否发生变化，怎样区分观察与变化证据？",
        "status": "awaiting_content",
        "resource_ids": [],
        "questions": [],
    },
    {
        "id": "relict",
        "title": "孑遗植物避难所",
        "subtitle": "生境比较与保护",
        "question": "地形和生境如何为孑遗植物提供适生条件？",
        "status": "awaiting_content",
        "resource_ids": [],
        "questions": [],
    },
    {
        "id": "tea",
        "title": "高山云雾茶",
        "subtitle": "水热条件与适生环境",
        "question": "哪些环境条件影响茶树生长，证据的适用范围是什么？",
        "status": "awaiting_content",
        "resource_ids": [],
        "questions": [],
    },
]

CATALOG = {
    "version": "prototype-2026-10-15",
    "title": "天目·寻境",
    "subtitle": "西天目山自然地理虚拟研学",
    "nodes": NODES,
    "resources": RESOURCES,
    "panorama_samples": PANORAMA_SAMPLES,
    "vegetation_zones": VEGETATION_ZONES,
    "guide_prompts": GUIDE_PROMPTS,
    "knowledge_cards": [
        {
            "id": item["id"],
            "title": item["title"],
            "sources": item["sources"],
        }
        for item in KNOWLEDGE_CARDS
    ],
    "themes": THEMES,
    "capabilities": {
        "photographs": True,
        "panorama": False,
        "local_panorama": True,
        "sandbox_2d": True,
        "knowledge_guide": True,
        "terrain": False,
        "profile": False,
        "generative_ai": False,
        "classroom": False,
    },
}

NODE_IDS = {item["id"] for item in NODES}
RESOURCE_BY_ID = {item["id"]: item for item in RESOURCES}
THEME_BY_ID = {item["id"]: item for item in THEMES}
QUESTION_IDS = {item["id"] for item in THEMES[0]["questions"]}


def match_guide_card(question: str) -> dict | None:
    """Select the reviewed course card to include in the model context."""
    normalized = question.strip().lower()
    best = None
    most_matches = 0
    for card in KNOWLEDGE_CARDS:
        if card["title"].lower() == normalized:
            best = card
            break
        matches = sum(keyword.lower() in normalized for keyword in card["keywords"])
        if matches > most_matches:
            best, most_matches = card, matches
    return best
