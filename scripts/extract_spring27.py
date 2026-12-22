#!/usr/bin/env python3
"""
Extract and validate Spring 2027 Pre-Advising datasets from:
  1. BSCSE-Course-Offering-Spring-27_Searchable.pdf (BSCSE course offerings, credits, prerequisites, recommended trimesters)
  2. IMG_20261215_0001_compressed-1.pdf (Authoritative Revised Exam Template for Mid & Final exams, aliases, BSDS coverage)

IMPORTANT:
- Both PDFs were visually inspected across all pages because BSCSE-Course-Offering-Spring-27_Searchable.pdf
  contains OCR errors in its embedded text layer (e.g. "Trimester 16" instead of "Trimester 10",
  "CSE 4331" instead of "CSE 4531") and IMG_20261215_0001_compressed-1.pdf is a scanned image PDF
  with a 0-character text layer.
- When running, this script cross-checks the offering PDF via pdfplumber (when present) and writes:
  - data/spring27-courses.json
  - data/spring27-exams.json
  - docs/spring27-extraction-audit.md
"""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from typing import Any

try:
    import pdfplumber  # type: ignore
except ImportError:
    pdfplumber = None


ROOT = Path(__file__).resolve().parent.parent
OFFERING_PDF = ROOT / "BSCSE-Course-Offering-Spring-27_Searchable.pdf"
EXAM_PDF = ROOT / "IMG_20261215_0001_compressed-1.pdf"

OUT_COURSES = ROOT / "data" / "spring27-courses.json"
OUT_EXAMS = ROOT / "data" / "spring27-exams.json"
OUT_AUDIT = ROOT / "docs" / "spring27-extraction-audit.md"


# ---------------------------------------------------------------------------
# 1. Visually verified raw rows from BSCSE-Course-Offering-Spring-27_Searchable.pdf
# Columns: (sectionGroup, recommendedTrimester, category, major, code, title, credits,
#           rawPrerequisite, offeringExamDay, offeringExamSlot, notes, flags)
# ---------------------------------------------------------------------------

def row(
    group: str,
    trimester: int | list[int],
    category: str,
    major: str | None,
    code: str,
    title: str,
    credits: float | int,
    raw_prereq: str,
    exam_day: int | None,
    exam_slot: str | None,
    *,
    is_lab: bool = False,
    is_fydp: bool = False,
    is_recommended_ged: bool = False,
    alternative_trimester: bool = False,
    source_flags: list[str] | None = None,
) -> dict[str, Any]:
    return {
        "group": group,
        "trimester": trimester,
        "category": category,
        "major": major,
        "code": code,
        "title": title,
        "credits": credits,
        "rawPrerequisite": raw_prereq,
        "offeringExamDay": exam_day,
        "offeringExamSlot": exam_slot,
        "isLab": is_lab,
        "isFydp": is_fydp,
        "isRecommendedGed": is_recommended_ged,
        "alternativeTrimester": alternative_trimester,
        "sourceFlags": source_flags or [],
    }


PLACEHOLDER_SLOTS = [
    {"trimester": 9, "placeholderCode": "GED OPT1", "title": "General Education Optional-I", "credits": 3, "rawPrerequisite": "X"},
    {"trimester": 10, "placeholderCode": "CSE ****", "title": "Elective - I", "credits": 3, "rawPrerequisite": "X"},
    {"trimester": 11, "placeholderCode": "GED OPT2", "title": "General Education Optional - II", "credits": 3, "rawPrerequisite": ""},
    {"trimester": 11, "placeholderCode": "CSE ****", "title": "Elective - II", "credits": 3, "rawPrerequisite": ""},
    {"trimester": 11, "placeholderCode": "CSE ****", "title": "Elective - III", "credits": 3, "rawPrerequisite": ""},
    {"trimester": 12, "placeholderCode": "GED OPT3", "title": "General Education Optional - III", "credits": 3, "rawPrerequisite": ""},
    {"trimester": 12, "placeholderCode": "CSE ****", "title": "Elective - IV", "credits": 3, "rawPrerequisite": ""},
    {"trimester": 12, "placeholderCode": "CSE ****", "title": "Elective - V", "credits": 3, "rawPrerequisite": ""},
]

OFFERING_ROWS: list[dict[str, Any]] = [
    # Trimester 1
    row("Trimester 1", 1, "Core", None, "ENG 1011", "English I", 3, "X", 1, "T1"),
    row("Trimester 1", 1, "Core", None, "CSE 2213", "Discrete Mathematics", 3, "X", 3, "T2"),
    row("Trimester 1", 1, "Core", None, "CSE 1110", "Introduction to Computer Systems", 1, "X", None, None, is_lab=True),
    row("Trimester 1", 1, "Core", None, "MATH 1151", "Fundamental Calculus", 3, "X", 2, "T2"),
    # Trimester 2
    row("Trimester 2", 2, "Core", None, "ENG 1013", "English II", 3, "ENG 1011", 1, "T2"),
    row("Trimester 2", 2, "Core", None, "CSE 1111", "Structured Programming Language", 3, "CSE 1110", 4, "T2"),
    row("Trimester 2", 2, "Core", None, "CSE 1112", "Structured Programming Language", 1, "CSE 1110", None, None, is_lab=True, source_flags=["title-omits-lab-in-pdf"]),
    row("Trimester 2", 2, "Core", None, "MATH 2183", "Calculus and Linear Algebra", 3, "MATH 1151", 5, "T3"),
    # Trimester 3
    row("Trimester 3", 3, "Core", None, "MATH 2201", "Coordinate Geometry and Vector", 3, "MATH 1151", 5, "T1", source_flags=["truncated-title-in-pdf"]),
    row("Trimester 3", 3, "Core", None, "PHY 2105", "Physics", 3, "X", 7, "T3"),
    row("Trimester 3", 3, "Core", None, "PHY 2106", "Physics Lab", 1, "X", None, None, is_lab=True),
    row("Trimester 3", 3, "Core", None, "CSE 2215", "Data Structure and Algorithms I", 3, "CSE 1111", 4, "T2"),
    row("Trimester 3", 3, "Core", None, "CSE 2216", "Data Structure and Algorithms I", 1, "CSE 1112", None, None, is_lab=True, source_flags=["title-omits-lab-in-pdf"]),
    # Trimester 4
    row("Trimester 4", 4, "Core", None, "MATH 2205", "Probability and Statistics", 3, "MATH 1151", 2, "T3"),
    row("Trimester 4", 4, "Core", None, "CSE 1325", "Digital Logic Design", 3, "X", 3, "T3"),
    row("Trimester 4", 4, "Core", None, "CSE 1326", "Digital Logic Design Lab", 1, "X", None, None, is_lab=True),
    row("Trimester 4", 4, "Core", None, "CSE 1115", "Object Oriented Programming", 3, "CSE 2215", 6, "T2"),
    row("Trimester 4", 4, "Core", None, "CSE 1116", "Object Oriented Programming Lab", 1, "CSE 2216", None, None, is_lab=True),
    # Trimester 5
    row("Trimester 5", 5, "Core", None, "CSE 4165", "Web Programming", 3, "CSE 1115, CSE 1116", 7, "T1"),
    row("Trimester 5", 5, "Core", None, "SOC 2101", "Society, Technology and Engineering", 3, "X", 1, "T3", source_flags=["truncated-title-in-pdf"]),
    row("Trimester 5", 5, "Core", None, "CSE 2217", "Data Structure and Algorithms II", 3, "CSE 2215", 5, "T2"),
    row("Trimester 5", 5, "Core", None, "CSE 2218", "Data Structure and Algorithms II", 1, "CSE 2216", None, None, is_lab=True, source_flags=["title-omits-lab-in-pdf"]),
    row("Trimester 5", 5, "Core", None, "EEE 2113", "Electrical Circuits", 3, "X", 6, "T3"),
    # Trimester 6
    row("Trimester 6", 6, "Core", None, "CSE 3521", "Database Management Systems", 3, "CSE 2215", 2, "T1"),
    row("Trimester 6", 6, "Core", None, "CSE 3522", "Database Management Systems Lab", 1, "CSE 2216", None, None, is_lab=True),
    row("Trimester 6", 6, "Core", None, "EEE 2123", "Electronics", 3, "EEE 2113", 6, "T3"),
    row("Trimester 6", 6, "Core", None, "EEE 2124", "Electronics Lab", 1, "X", None, None, is_lab=True),
    row("Trimester 6", 6, "Core", None, "BIO 3105", "Biology for Engineers", 3, "X", 3, "T3"),
    # Trimester 7
    row("Trimester 7", 7, "Core", None, "CSE 3313", "Computer Architecture", 3, "CSE 1325", 1, "T3"),
    row("Trimester 7", 7, "Core", None, "CSE 2118", "Advanced Object Oriented", 1, "CSE 1116", None, None, is_lab=True, source_flags=["truncated-title-in-pdf"]),
    row("Trimester 7", 7, "Core", None, "CSE 3811", "Artificial Intelligence", 3, "MATH 2205, CSE 2217", 3, "T1"),
    row("Trimester 7", 7, "Core", None, "CSE 3812", "Artificial Intelligence Lab", 1, "MATH 2205, CSE 2218", None, None, is_lab=True),
    row("Trimester 7", 7, "Core", None, "CSE 3411", "System Analysis and Design", 3, "CSE 3521", 5, "T1"),
    row("Trimester 7", 7, "Core", None, "CSE 3412", "System Analysis and Design Lab", 1, "CSE 3522", None, None, is_lab=True),
    # Trimester 8
    row("Trimester 8", 8, "Core", None, "CSE 4325", "Microprocessors and Microcontrollers", 3, "CSE 3313", 2, "T2"),
    row("Trimester 8", 8, "Core", None, "CSE 4326", "Microprocessors and Microcontrollers", 1, "EEE 2124", None, None, is_lab=True, source_flags=["title-omits-lab-in-pdf"]),
    row("Trimester 8", 8, "Core", None, "CSE 3421", "Software Engineering", 3, "CSE 3411", 5, "T3"),
    row("Trimester 8", 8, "Core", None, "CSE 3422", "Software Engineering Lab", 1, "CSE 3412", None, None, is_lab=True),
    row("Trimester 8", 8, "Core", None, "CSE 4889", "Machine Learning", 3, "CSE 3811, CSE 3812", 1, "T3"),
    # Trimester 9
    row("Trimester 9", 9, "Core", None, "CSE 2233", "Theory of Computation", 3, "X", 7, "T2"),
    row("Trimester 9", 9, "Core", None, "PMG 4101", "Project Management", 3, "CSE 3411", 3, "T2"),
    row("Trimester 9", 9, "Core", None, "CSE 3711", "Computer Networks", 3, "CSE 2217", 4, "T3"),
    row("Trimester 9", 9, "Core", None, "CSE 3712", "Computer Networks Lab", 1, "X", None, None, is_lab=True),
    # Trimester 10 (OCR misreads header as "Trimester 16")
    row("Trimester 10", 10, "Core", None, "CSE 4531", "Computer Security", 3, "CSE 3711, CSE 4509", 6, "T3", source_flags=["co-trimester-prereq-cse4509"]),
    row("Trimester 10", 10, "FYDP", None, "CSE 4000 A", "Final Year Design Project - I", 2, "minimum 85 credits", None, None, is_fydp=True),
    row("Trimester 10", 10, "Core", None, "CSE 4509", "Operating Systems", 3, "X", 1, "T1"),
    row("Trimester 10", 10, "Core", None, "CSE 4510", "Operating Systems Laboratory", 1, "X", None, None, is_lab=True),
    # Trimester 11
    row("Trimester 11", 11, "FYDP", None, "CSE 4000 B", "Final Year Design Project - II", 2, "CSE 4000 A", None, None, is_fydp=True),
    row("Trimester 11", 11, "Core", None, "EEE 4261", "Green Computing", 3, "X", 5, "T1"),
    # Trimester 12
    row("Trimester 12", 12, "FYDP", None, "CSE 4000 C", "Final Year Design Project - III", 2, "CSE 4000 A & CSE 4000 B", None, None, is_fydp=True),

    # General Education Optional-I, II, III in Trimester 9, 10, 11
    row("General Education Optional", [9, 10, 11, 12], "GED Optional", None, "GED 1005", "AI Literacy and Prompt Engineering", 3, "X", 1, "T1", is_recommended_ged=True, source_flags=["ged1005-short-title-in-pdf"]),
    row("General Education Optional", [9, 10, 11, 12], "GED Optional", None, "ECO 4101", "Economics", 3, "X", 6, "T1"),
    row("General Education Optional", [9, 10, 11, 12], "GED Optional", None, "IPE 3401", "Industrial and Operational", 3, "X", 1, "T1", is_recommended_ged=True, source_flags=["truncated-title-in-pdf"]),
    row("General Education Optional", [9, 10, 11, 12], "GED Optional", None, "ACT 2111", "Financial and Managerial Accounting", 3, "X", 2, "T3", is_recommended_ged=True),
    row("General Education Optional", [9, 10, 11, 12], "GED Optional", None, "TEC 2499", "Technology Entrepreneurship", 3, "X", 3, "T2", is_recommended_ged=True),

    # Electives: Major Network and Cyber Security / Network and communications
    row("Elective", [10, 11, 12], "Elective", "Network and Cyber Security", "CSE 4125", "Ethical Hacking and Network Defense", 3, "CSE 4531", 1, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Network and Cyber Security", "CSE 4121", "Security Monitoring", 3, "CSE 4531", 2, "T1", source_flags=["ocr-read-prereq-as-cse4331"]),
    row("Elective", [10, 11, 12], "Elective", "Network and Cyber Security", "CSE 4777", "Network Security", 3, "CSE 4531", 3, "T3"),

    # Electives: Major Software Engineering with AI / Software Engineering
    row("Elective", [10, 11, 12], "Elective", "Software Engineering with AI", "CSE 4587", "Cloud Computing", 3, "CSE 4509, CSE 3711", 5, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Software Engineering with AI", "CSE 4451", "Human Computer Interaction", 3, "Minimum Completed Credit 70", 3, "T1"),
    row("Elective", [10, 11, 12], "Elective", "Software Engineering with AI", "CSE 4435", "Software Architecture", 3, "X", 4, "T2"),
    row("Elective", [10, 11, 12], "Elective", "Software Engineering with AI", "CSE 4181", "Mobile Application Development", 3, "CSE 4165", 6, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Software Engineering with AI", "CSE 4495", "Software Testing and Quality", 3, "CSE 3421", 7, "T3", source_flags=["truncated-title-in-pdf"]),

    # Electives: Major Embedded System, Robotics, and AI / Hardware
    row("Elective", [10, 11, 12], "Elective", "Embedded System, Robotics, and AI", "CSE 4327", "VLSI Design", 3, "CSE 4327", 4, "T1", source_flags=["self-prerequisite-in-pdf"]),
    row("Elective", [10, 11, 12], "Elective", "Embedded System, Robotics, and AI", "CSE 4379", "Real-time Embedded Systems", 3, "CSE 4325", 2, "T1"),
    row("Elective", [10, 11, 12], "Elective", "Embedded System, Robotics, and AI", "CSE 4337", "Robotics", 3, "CSE 4325", 5, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Embedded System, Robotics, and AI", "CSE 4813", "Deep Learning", 3, "CSE 4889", 1, "T3", alternative_trimester=True),
    row("Elective", [10, 11, 12], "Elective", "Embedded System, Robotics, and AI", "CSE 4815", "Generative AI", 3, "CSE 4889", 7, "T2"),

    # Electives: Major AI and Data Science / Data Science
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4889", "Machine Learning", 3, "CSE 3811, CSE 3812", 1, "T3"),
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4817", "Big Data Analytics", 3, "CSE 4889", 5, "T3"),
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4883", "Digital Image Processing", 3, "CSE 4889", 4, "T1"),
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4811", "Natural Language Processing", 3, "CSE 4889", 4, "T1"),
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4813", "Deep Learning", 3, "CSE 4889", 1, "T3", alternative_trimester=True),
    row("Elective", [10, 11, 12], "Elective", "AI and Data Science", "CSE 4815", "Generative AI", 3, "CSE 4889", 7, "T2"),

    # Electives: Major Business System Engineering
    row("Elective", [10, 11, 12], "Elective", "Business System Engineering", "CSE 4817", "Big Data Analytics", 3, "CSE 4889", 5, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Business System Engineering", "CSE 4133", "Business Intelligence", 3, "CSE 3411", 6, "T3"),
    row("Elective", [10, 11, 12], "Elective", "Business System Engineering", "CSE 4949", "IT Audit: Concepts and Practice", 3, "CSE 3421", 3, "T3", alternative_trimester=True),
]


# ---------------------------------------------------------------------------
# 2. Authoritative Revised Exam Template (IMG_20261215_0001_compressed-1.pdf)
# Each entry represents one distinct course binding inside a template cell.
# ---------------------------------------------------------------------------

def ex(
    day: int,
    slot: str,
    code: str,
    aliases: list[str],
    programs: list[str],
    raw_cell_text: str,
    applicability: str = "mid-and-final",
    program_notes: str | None = None,
) -> dict[str, Any]:
    return {
        "day": day,
        "slot": slot,
        "courseCode": code,
        "aliases": aliases,
        "programs": programs,
        "applicability": applicability,
        "rawCellText": raw_cell_text,
        "programNotes": program_notes,
    }


EXAM_TEMPLATE_ENTRIES: list[dict[str, Any]] = [
    # Day 1 - T1
    ex(1, "T1", "ENG 1011", ["ENG 101"], ["BSCSE", "BSDS"], "ENG 1011/ENG 101 (BSCSE/BSDS)"),
    ex(1, "T1", "CSE 4509", ["CSI 309"], ["BSCSE"], "CSI 309/CSE 4509 (BSCSE)/CSE 4511 (BSDS)", program_notes="Shared slot with BSDS course CSE 4511"),
    ex(1, "T1", "CSE 4511", ["CSI 309"], ["BSDS"], "CSI 309/CSE 4509 (BSCSE)/CSE 4511 (BSDS)", program_notes="BSDS Operating Systems code mapped with BSCSE CSE 4509"),
    ex(1, "T1", "GED 1005", [], ["BSCSE", "BSDS"], "GED 1005 (BSCSE/BSDS) (Only Final Exam)", applicability="final-only"),
    ex(1, "T1", "DS 4491", [], ["BSDS"], "DS 4491 (BSDS)"),
    ex(1, "T1", "IPE 3401", ["IPE 401"], ["BSCSE", "BSDS"], "IPE 401/IPE 3401 (BSCSE/BSDS)"),
    # Day 1 - T2
    ex(1, "T2", "ENG 1013", ["ENG 103"], ["BSCSE", "BSDS"], "ENG 1013/ENG 103 (BSCSE/BSDS)"),
    ex(1, "T2", "DS 4217", [], ["BSDS"], "DS 4217 (BSDS)"),
    ex(1, "T2", "DS 3885", [], ["BSDS"], "DS 3885 (BSDS)"),
    # Day 1 - T3
    ex(1, "T3", "CSE 3313", ["CSE 313"], ["BSCSE"], "CSE 313/CSE 3313 (BSCSE)"),
    ex(1, "T3", "SOC 2101", ["SOC 101"], ["BSCSE"], "SOC 101/SOC 2101 (BSCSE) SOC 2102 (BSDS)", program_notes="Shared slot with BSDS SOC 2102"),
    ex(1, "T3", "SOC 2102", ["SOC 101"], ["BSDS"], "SOC 101/SOC 2101 (BSCSE) SOC 2102 (BSDS)"),
    ex(1, "T3", "MATH 2107", [], ["BSDS"], "MATH 2107 (BSDS)"),
    ex(1, "T3", "CSE 4889", ["CSE 489"], ["BSCSE"], "CSE 489/CSE 4889 (BSCSE) DS 4889 (BSDS)", program_notes="Shared slot with BSDS DS 4889"),
    ex(1, "T3", "DS 4889", [], ["BSDS"], "CSE 489/CSE 4889 (BSCSE) DS 4889 (BSDS)"),
    ex(1, "T3", "CSE 4813", [], ["BSCSE"], "CSE 4813 (BSCSE)/DS 4211 (BSDS)", program_notes="Shared slot with BSDS DS 4211"),
    ex(1, "T3", "DS 4211", [], ["BSDS"], "CSE 4813 (BSCSE)/DS 4211 (BSDS)"),
    ex(1, "T3", "CSE 4125", [], ["BSCSE"], "CSE 4125 (BSCSE) (Only Final Exam)", applicability="final-only"),

    # Day 2 - T1
    ex(2, "T1", "CSE 4121", [], ["BSCSE"], "CSE 4121 (BSCSE)"),
    ex(2, "T1", "CSE 3521", ["CSI 221"], ["BSCSE", "BSDS"], "CSI 221/CSE 3521 (BSCSE/BSDS)"),
    ex(2, "T1", "CSE 4379", [], ["BSCSE"], "CSE 4379 (BSCSE)"),
    # Day 2 - T2
    ex(2, "T2", "CSE 4325", ["CSE 425"], ["BSCSE"], "CSE 425/CSE 4325 (BSCSE)"),
    ex(2, "T2", "MATH 1151", ["MATH 151"], ["BSCSE", "BSDS"], "MATH 151/MATH 1151 (BSCSE/BSDS)"),
    # Day 2 - T3
    ex(2, "T3", "ACT 2111", ["ACT 111"], ["BSCSE", "BSDS"], "ACT 111/ACT 2111 (BSCSE/BSDS)"),
    ex(2, "T3", "MATH 2205", ["STAT 205"], ["BSCSE", "BSDS"], "STAT 205/MATH 2205 (BSCSE/BSDS)"),

    # Day 3 - T1
    ex(3, "T1", "CSE 3811", ["CSI 341"], ["BSCSE"], "CSI 341/CSE 3811 (BSCSE)"),
    ex(3, "T1", "CSE 4451", ["CSE 451"], ["BSCSE"], "CSE 4451/CSE 451 (BSCSE)/DS 4123 (BSDS) (Only Final Exam)", applicability="final-only", program_notes="Shared slot with BSDS DS 4123"),
    ex(3, "T1", "DS 4123", [], ["BSDS"], "CSE 4451/CSE 451 (BSCSE)/DS 4123 (BSDS) (Only Final Exam)", applicability="final-only"),
    # Day 3 - T2
    ex(3, "T2", "CSE 2213", ["CSI 219"], ["BSCSE", "BSDS"], "CSI 219/CSE 2213 (BSCSE/BSDS)"),
    ex(3, "T2", "PMG 4101", ["CSE 469"], ["BSCSE"], "CSE 469/PMG 4101 (BSCSE)"),
    ex(3, "T2", "TEC 2499", [], ["BSCSE", "BSDS"], "TEC 2499 (BSCSE/BSDS) (Only Final Exam)", applicability="final-only"),
    # Day 3 - T3
    ex(3, "T3", "CSE 1325", ["CSE 225"], ["BSCSE"], "CSE 225/CSE 1325 (BSCSE)"),
    ex(3, "T3", "DS 4119", [], ["BSDS"], "DS 4119 (BSDS)"),
    ex(3, "T3", "CSE 4949", [], ["BSCSE"], "CSE 4949 (BSCSE)"),
    ex(3, "T3", "BIO 3105", [], ["BSCSE"], "BIO 3105 (BSCSE)/BIO 3107 (BSDS)", program_notes="Shared slot with BSDS BIO 3107"),
    ex(3, "T3", "BIO 3107", [], ["BSDS"], "BIO 3105 (BSCSE)/BIO 3107 (BSDS)"),
    ex(3, "T3", "CSE 4777", [], ["BSCSE"], "CSE 4777 (Elective) (BSCSE)"),

    # Day 4 - T1
    ex(4, "T1", "CSE 4883", ["CSI 483"], ["BSCSE"], "CSI 483/CSE 4883 (BSCSE)"),
    ex(4, "T1", "CSE 4327", [], ["BSCSE"], "CSE 4327 (BSCSE)"),
    ex(4, "T1", "CSE 4811", [], ["BSCSE"], "CSE 4811 (BSCSE) DS 4213 (BSDS) (Only Final Exam)", applicability="final-only", program_notes="Shared slot with BSDS DS 4213"),
    ex(4, "T1", "DS 4213", [], ["BSDS"], "CSE 4811 (BSCSE) DS 4213 (BSDS) (Only Final Exam)", applicability="final-only"),
    # Day 4 - T2
    ex(4, "T2", "CSE 1111", ["CSI 121"], ["BSCSE"], "CSI 121/CSE 1111 (BSCSE)"),
    ex(4, "T2", "CSE 2215", ["CSI 217"], ["BSCSE", "BSDS"], "CSI 217/CSE 2215 (BSCSE/BSDS)"),
    ex(4, "T2", "DS 1501", [], ["BSDS"], "DS 1501 (BSDS)"),
    ex(4, "T2", "CSE 4435", [], ["BSCSE"], "CSE 4435 (BSCSE)"),
    ex(4, "T2", "DS 2251", [], ["BSDS"], "DS 2251 (BSDS)"),
    # Day 4 - T3
    ex(4, "T3", "CSE 3711", ["CSE 323"], ["BSCSE"], "CSE 323/CSE 3711 (BSCSE)"),
    ex(4, "T3", "CSE 4523", [], ["BSCSE"], "DS 4523 (BSDS)/CSE 4523 (BSCSE)", program_notes="Not listed in Spring 2027 BSCSE Offering PDF"),
    ex(4, "T3", "DS 4523", [], ["BSDS"], "DS 4523 (BSDS)/CSE 4523 (BSCSE)"),
    ex(4, "T3", "DS 3101", [], ["BSDS"], "DS 3101 (BSDS)"),

    # Day 5 - T1
    ex(5, "T1", "MATH 2201", ["MATH 201"], ["BSCSE"], "MATH 201/MATH 2201 (BSCSE) MATH 1153 (BSDS)", program_notes="Shared slot with BSDS MATH 1153"),
    ex(5, "T1", "MATH 1153", [], ["BSDS"], "MATH 201/MATH 2201 (BSCSE) MATH 1153 (BSDS)"),
    ex(5, "T1", "CSE 3411", ["CSI 311"], ["BSCSE", "BSDS"], "CSI 311/CSE 3411 (BSCSE/BSDS)"),
    ex(5, "T1", "EEE 4261", [], ["BSCSE"], "EEE 4261 (Only Final Exam) (BSCSE)", applicability="final-only"),
    # Day 5 - T2
    ex(5, "T2", "CSE 2217", ["CSI 227"], ["BSCSE", "BSDS"], "CSI 227/CSE 2217 (BSCSE/BSDS)"),
    ex(5, "T2", "DS 1101", [], ["BSDS"], "DS 1101 (BSDS)"),
    # Day 5 - T3
    ex(5, "T3", "CSE 3421", ["CSI 321"], ["BSCSE", "BSDS"], "CSI 321/CSE 3421 (BSCSE/BSDS)"),
    ex(5, "T3", "CSE 4587", [], ["BSCSE", "BSDS"], "CSE 4587 (BSCSE/BSDS) (Only Final Exam)", applicability="final-only"),
    ex(5, "T3", "CSE 4337", [], ["BSCSE"], "CSE 4337 (BSCSE)"),
    ex(5, "T3", "CSE 4817", [], ["BSCSE"], "CSE 4817 (BSCSE) DS 4817 (BSDS)", program_notes="Shared slot with BSDS DS 4817"),
    ex(5, "T3", "DS 4817", [], ["BSDS"], "CSE 4817 (BSCSE) DS 4817 (BSDS)"),
    ex(5, "T3", "MATH 2183", ["MATH 183"], ["BSCSE"], "MATH 183/MATH 2183 (BSCSE)"),

    # Day 6 - T1
    ex(6, "T1", "BDS 1201", ["BDS 1202"], ["BSCSE", "BSDS"], "BDS 1201/BDS 1202 (BSCSE) BDS 1201 (BSDS)", program_notes="BSCSE allows BDS 1202 alias; not in Spring 2027 BSCSE Offering PDF"),
    ex(6, "T1", "ECO 4101", ["ECO 213"], ["BSCSE", "BSDS"], "ECO 213/ECO 4101 (BSCSE/BSDS)"),
    ex(6, "T1", "DS 3521", [], ["BSDS"], "DS 3521 (BSDS)"),
    # Day 6 - T2
    ex(6, "T2", "CSE 1115", ["CSI 211"], ["BSCSE"], "CSI 211/CSE 1115 (BSCSE)"),
    ex(6, "T2", "DS 1115", [], ["BSDS"], "DS 1115 (BSDS)"),
    ex(6, "T2", "DS 4825", [], ["BSDS"], "DS 4825 (BSDS)"),
    # Day 6 - T3
    ex(6, "T3", "EEE 2113", ["CSE 113"], ["BSCSE"], "CSE 113/EEE 2113 (BSCSE)"),
    ex(6, "T3", "EEE 2123", ["CSE 123"], ["BSCSE"], "CSE 123/EEE 2123 (BSCSE)"),
    ex(6, "T3", "CSE 4531", [], ["BSCSE"], "CSE 4531 (BSCSE) (Only Final Exam)", applicability="final-only"),
    ex(6, "T3", "CSE 4181", ["CSE 481"], ["BSCSE"], "CSE 481/CSE 4181 (Only Final Exam) (BSCSE)", applicability="final-only"),
    ex(6, "T3", "CSE 4133", [], ["BSCSE"], "CSE 4133 (BSCSE)"),
    ex(6, "T3", "DS 3120", [], ["BSDS"], "DS 3120 (BSDS) (Only Final Exam)", applicability="final-only"),

    # Day 7 - T1
    ex(7, "T1", "DS 4891", [], ["BSDS"], "DS 4891 (BSDS)"),
    ex(7, "T1", "CSE 4165", ["CSE 465"], ["BSCSE"], "CSE 465/CSE 4165 (BSCSE)"),
    ex(7, "T1", "DS 4115", [], ["BSDS"], "DS 4115 (BSDS) (Only Final Exam)", applicability="final-only"),
    # Day 7 - T2
    ex(7, "T2", "CSE 2233", ["CSI 233"], ["BSCSE"], "CSI 233/CSE 2233 (BSCSE)"),
    ex(7, "T2", "CSE 4815", [], ["BSCSE"], "CSE 4815 (BSCSE)"),
    ex(7, "T2", "DS 4229", [], ["BSDS"], "DS 4229 (BSDS)"),
    ex(7, "T2", "CSE 4399", [], ["BSCSE"], "CSE 4399 (BSCSE)", program_notes="Not listed in Spring 2027 BSCSE Offering PDF"),
    # Day 7 - T3
    ex(7, "T3", "PHY 2105", ["PHY 105"], ["BSCSE", "BSDS"], "PHY 2105/PHY 105 (BSCSE/BSDS)"),
    ex(7, "T3", "CSE 4495", ["CSE 495"], ["BSCSE"], "CSE 4495/CSE 495 (BSCSE) (Only Final Exam)", applicability="final-only"),
    ex(7, "T3", "DS 3881", [], ["BSDS"], "DS 3881 (BSDS)"),
]

TEMPLATE_ONLY_METADATA: dict[str, dict[str, Any]] = {
    "BDS 1201": {"title": "Bangladesh Studies (Exam Template Only)", "credits": None, "category": "Template Only"},
    "CSE 4523": {"title": "BSCSE Course (Exam Template Only)", "credits": None, "category": "Template Only"},
    "CSE 4399": {"title": "Special Topic / Elective (Exam Template Only)", "credits": None, "category": "Template Only"},
}

HISTORICAL_SUPPLEMENT_COURSES: list[dict[str, Any]] = [
    {
        "code": "CSE 4891",
        "aliases": [],
        "title": "Data Mining",
        "credits": 3,
        "recommendedTrimester": 10,
        "offeredTrimesters": [10, 11, 12],
        "categories": ["Elective"],
        "majors": ["AI and Data Science", "Business System Engineering"],
        "prerequisiteCourses": ["CSE 4889", "CSE 3811"],
        "prerequisitesByMajor": [
            {"major": "AI and Data Science", "courses": ["CSE 4889"]},
            {"major": "Business System Engineering", "courses": ["CSE 3811"]},
        ],
        "minCredits": None,
        "prerequisiteRaw": "CSE 4889 (AI and Data Science); CSE 3811 (Business System Engineering) [Fall 2026 historical]",
        "isLab": False,
        "isFydp": False,
        "isRecommendedGed": False,
        "alternativeTrimester": False,
        "programs": ["BSCSE"],
        "prerequisiteCoverage": "complete",
        "inOfferingPdf": False,
        "inExamTemplate": False,
        "offeringExamDay": None,
        "offeringExamSlot": None,
        "examDay": 7,
        "examSlot": "T1",
        "examApplicability": "mid-and-final",
        "isHistoricalFallback": True,
        "historicalSource": "Fall 2026 course offering PDF (pages 4-5)",
        "examScheduleConfirmed": False,
        "discrepancies": ["not-officially-offered-spring27-fall26-historical-data"],
        "appearances": [
            {
                "group": "Elective (Fall 2026 historical)",
                "category": "Elective",
                "major": "AI and Data Science",
                "trimesters": [10, 11, 12],
            },
            {
                "group": "Elective (Fall 2026 historical)",
                "category": "Elective",
                "major": "Business System Engineering",
                "trimesters": [10, 11, 12],
            },
        ],
    }
]


def parse_prerequisite(raw: str) -> dict[str, Any]:
    cleaned = raw.strip()
    if not cleaned or cleaned.upper() == "X":
        return {"raw": cleaned or "X", "courses": [], "minCredits": None, "notes": None}

    min_credits_match = re.search(
        r"minimum(?:\s+completed)?\s+(?:(\d+)\s+credits?|credits?\s*(\d+))",
        cleaned,
        re.IGNORECASE,
    )
    if min_credits_match:
        credits_val = int(min_credits_match.group(1) or min_credits_match.group(2))
        return {
            "raw": cleaned,
            "courses": [],
            "minCredits": credits_val,
            "notes": cleaned,
        }

    codes = re.findall(r"\b([A-Z]{2,4}\s+\d{4}(?:\s+[A-Z])?)\b", cleaned)
    normalized = [re.sub(r"\s+", " ", c.strip()) for c in codes]
    # Preserve order without duplicates
    seen: list[str] = []
    for c in normalized:
        if c not in seen:
            seen.append(c)

    return {
        "raw": cleaned,
        "courses": seen,
        "minCredits": None,
        "notes": None if seen else cleaned,
    }


def cross_check_offering_pdf() -> dict[str, Any]:
    report: dict[str, Any] = {
        "offeringPdfExists": OFFERING_PDF.exists(),
        "examPdfExists": EXAM_PDF.exists(),
        "offeringPdfPages": None,
        "ocrAnomaliesObserved": [],
    }
    if pdfplumber and OFFERING_PDF.exists():
        with pdfplumber.open(str(OFFERING_PDF)) as pdf:
            report["offeringPdfPages"] = len(pdf.pages)
            full_text = "\n".join((p.extract_text() or "") for p in pdf.pages)
            if "Trimester 16" in full_text:
                report["ocrAnomaliesObserved"].append('Embedded text layer reads "Trimester 16" on page 3 (visually verified as "Trimester 10").')
            if "CSE 4331" in full_text:
                report["ocrAnomaliesObserved"].append('Embedded text layer reads "CSE 4331" in CSE 4121 prerequisite cell (visually verified as "CSE 4531").')
    return report


def build_datasets() -> tuple[dict[str, Any], dict[str, Any], str]:
    pdf_check = cross_check_offering_pdf()

    # Index exam template by courseCode
    exam_by_code: dict[str, dict[str, Any]] = {}
    for entry in EXAM_TEMPLATE_ENTRIES:
        code = entry["courseCode"]
        if code in exam_by_code:
            raise ValueError(f"Duplicate exam entry for canonical code {code}")
        exam_by_code[code] = entry

    # Deduplicate offering rows across majors / sections while preserving all associations
    course_map: dict[str, dict[str, Any]] = {}
    duplicate_offering_codes: list[str] = []

    for r in OFFERING_ROWS:
        code = r["code"]
        prereq = parse_prerequisite(r["rawPrerequisite"])
        trimesters = [r["trimester"]] if isinstance(r["trimester"], int) else list(r["trimester"])

        if code not in course_map:
            course_map[code] = {
                "code": code,
                "aliases": [],
                "title": r["title"],
                "credits": r["credits"],
                "recommendedTrimester": min(trimesters),
                "offeredTrimesters": sorted(set(trimesters)),
                "categories": [r["category"]],
                "majors": [r["major"]] if r["major"] else [],
                "prerequisiteCourses": prereq["courses"],
                "minCredits": prereq["minCredits"],
                "prerequisiteRaw": prereq["raw"],
                "isLab": r["isLab"],
                "isFydp": r["isFydp"],
                "isRecommendedGed": r["isRecommendedGed"],
                "alternativeTrimester": r["alternativeTrimester"],
                "programs": ["BSCSE"],
                "prerequisiteCoverage": "complete",
                "inOfferingPdf": True,
                "inExamTemplate": code in exam_by_code,
                "offeringExamDay": r["offeringExamDay"],
                "offeringExamSlot": r["offeringExamSlot"],
                "examDay": None,
                "examSlot": None,
                "examApplicability": "unknown",
                "discrepancies": list(r["sourceFlags"]),
                "appearances": [
                    {
                        "group": r["group"],
                        "category": r["category"],
                        "major": r["major"],
                        "trimesters": trimesters,
                    }
                ],
            }
        else:
            duplicate_offering_codes.append(f"{code} ({r['category']}{' - ' + r['major'] if r['major'] else ''})")
            existing = course_map[code]
            existing["offeredTrimesters"] = sorted(set(existing["offeredTrimesters"] + trimesters))
            if r["category"] not in existing["categories"]:
                existing["categories"].append(r["category"])
            if r["major"] and r["major"] not in existing["majors"]:
                existing["majors"].append(r["major"])
            existing["alternativeTrimester"] = existing["alternativeTrimester"] or r["alternativeTrimester"]
            for flag in r["sourceFlags"]:
                if flag not in existing["discrepancies"]:
                    existing["discrepancies"].append(flag)
            existing["appearances"].append(
                {
                    "group": r["group"],
                    "category": r["category"],
                    "major": r["major"],
                    "trimesters": trimesters,
                }
            )
            # Consistency checks on duplicated rows
            if existing["prerequisiteRaw"] != prereq["raw"]:
                raise ValueError(f"Conflicting prereq on duplicate {code}: {existing['prerequisiteRaw']} vs {prereq['raw']}")
            if existing["offeringExamDay"] != r["offeringExamDay"] or existing["offeringExamSlot"] != r["offeringExamSlot"]:
                raise ValueError(f"Conflicting offering exam on duplicate {code}")

    # Reconcile offering courses with authoritative exam template
    final_only_mismatches: list[str] = []
    self_prereqs: list[str] = []
    alt_trimester_in_template: list[str] = []
    offering_exam_slot_mismatches: list[str] = []
    template_bscse_missing_from_offering: list[str] = []
    bsds_exam_only_codes: list[str] = []

    for code, c in course_map.items():
        if code in c["prerequisiteCourses"]:
            self_prereqs.append(code)
            if "self-prerequisite-in-pdf" not in c["discrepancies"]:
                c["discrepancies"].append("self-prerequisite-in-pdf")

        if code in exam_by_code:
            ex_row = exam_by_code[code]
            c["aliases"] = ex_row["aliases"]
            c["examDay"] = ex_row["day"]
            c["examSlot"] = ex_row["slot"]
            c["examApplicability"] = ex_row["applicability"]
            # Preserve BSDS program tag if shared in template
            c["programs"] = ex_row["programs"]

            if c["offeringExamDay"] != ex_row["day"] or c["offeringExamSlot"] != ex_row["slot"]:
                offering_exam_slot_mismatches.append(
                    f"{code}: offering Day {c['offeringExamDay']} {c['offeringExamSlot']} vs template Day {ex_row['day']} {ex_row['slot']}"
                )
                c["discrepancies"].append("exam-day-slot-mismatch")

            if ex_row["applicability"] == "final-only":
                final_only_mismatches.append(code)
                c["discrepancies"].append("final-only-omitted-in-offering-pdf")

            if c["alternativeTrimester"]:
                alt_trimester_in_template.append(code)
                c["discrepancies"].append("alternative-trimester-present-on-exam-template")
        else:
            if c["isLab"] or c["isFydp"]:
                c["examApplicability"] = "na"
            else:
                c["examApplicability"] = "unknown"
                c["discrepancies"].append("missing-from-exam-template")

    # Add template-only BSCSE and BSDS-only courses cleanly flagged
    for code, ex_row in exam_by_code.items():
        if code in course_map:
            continue
        is_bscse = "BSCSE" in ex_row["programs"]
        if is_bscse:
            template_bscse_missing_from_offering.append(code)
            meta = TEMPLATE_ONLY_METADATA.get(code, {})
            course_map[code] = {
                "code": code,
                "aliases": ex_row["aliases"],
                "title": meta.get("title", f"{code} (Exam Template Only)"),
                "credits": meta.get("credits", None),
                "recommendedTrimester": None,
                "offeredTrimesters": [],
                "categories": [meta.get("category", "Template Only")],
                "majors": [],
                "prerequisiteCourses": [],
                "minCredits": None,
                "prerequisiteRaw": "",
                "isLab": False,
                "isFydp": False,
                "isRecommendedGed": False,
                "alternativeTrimester": False,
                "programs": ex_row["programs"],
                "prerequisiteCoverage": "unavailable",
                "inOfferingPdf": False,
                "inExamTemplate": True,
                "offeringExamDay": None,
                "offeringExamSlot": None,
                "examDay": ex_row["day"],
                "examSlot": ex_row["slot"],
                "examApplicability": ex_row["applicability"],
                "discrepancies": ["in-exam-template-not-in-bscse-offering-pdf"],
                "appearances": [],
            }
        else:
            bsds_exam_only_codes.append(code)
            course_map[code] = {
                "code": code,
                "aliases": ex_row["aliases"],
                "title": f"{code} (BSDS Exam Schedule Only)",
                "credits": None,
                "recommendedTrimester": None,
                "offeredTrimesters": [],
                "categories": ["BSDS Exam Only"],
                "majors": [],
                "prerequisiteCourses": [],
                "minCredits": None,
                "prerequisiteRaw": "",
                "isLab": False,
                "isFydp": False,
                "isRecommendedGed": False,
                "alternativeTrimester": False,
                "programs": ex_row["programs"],
                "prerequisiteCoverage": "unavailable",
                "inOfferingPdf": False,
                "inExamTemplate": True,
                "offeringExamDay": None,
                "offeringExamSlot": None,
                "examDay": ex_row["day"],
                "examSlot": ex_row["slot"],
                "examApplicability": ex_row["applicability"],
                "discrepancies": ["bsds-offering-and-prereqs-not-in-source-pdf"],
                "appearances": [],
            }

    # Add Fall 2026 historical supplements (clearly flagged as unconfirmed for Spring 2027)
    for hist in HISTORICAL_SUPPLEMENT_COURSES:
        if hist["code"] not in course_map:
            course_map[hist["code"]] = hist

    courses_list = list(course_map.values())

    courses_payload = {
        "term": "Spring 2027",
        "sources": {
            "bscseCourseOffering": OFFERING_PDF.name,
            "examTemplate": EXAM_PDF.name,
        },
        "coverage": {
            "bscse": "complete",
            "bsds": "exam-template-only (no BSDS offering or prerequisite document provided)",
        },
        "counts": {
            "offeringRawRows": len(OFFERING_ROWS) + len(PLACEHOLDER_SLOTS),
            "offeringPlaceholderRows": len(PLACEHOLDER_SLOTS),
            "offeringDeduplicatedCourses": sum(1 for c in courses_list if c["inOfferingPdf"]),
            "templateOnlyBscseCourses": len(template_bscse_missing_from_offering),
            "bsdsExamOnlyCourses": len(bsds_exam_only_codes),
            "historicalSupplementCourses": sum(1 for c in courses_list if c.get("isHistoricalFallback")),
            "totalCatalogEntries": len(courses_list),
        },
        "placeholderSlots": PLACEHOLDER_SLOTS,
        "courses": courses_list,
    }

    exams_payload = {
        "term": "Spring 2027",
        "source": EXAM_PDF.name,
        "slotDefinitions": {
            "regular": {
                "T1": {"label": "T1", "start": "09:00 AM", "end": "11:00 AM", "startMin": 540, "endMin": 660},
                "T2": {"label": "T2", "start": "11:45 AM", "end": "01:45 PM", "startMin": 705, "endMin": 825},
                "T3": {"label": "T3", "start": "02:30 PM", "end": "04:30 PM", "startMin": 870, "endMin": 990},
            },
            "friday": {
                "T1": {"label": "T1", "start": "08:30 AM", "end": "10:30 AM", "startMin": 510, "endMin": 630},
                "T2": {"label": "T2", "start": "11:00 AM", "end": "01:00 PM", "startMin": 660, "endMin": 780},
                "T3": {"label": "T3", "start": "02:30 PM", "end": "04:30 PM", "startMin": 870, "endMin": 990},
            },
        },
        "counts": {
            "totalTemplateEntries": len(EXAM_TEMPLATE_ENTRIES),
            "bscseEntries": sum(1 for e in EXAM_TEMPLATE_ENTRIES if "BSCSE" in e["programs"]),
            "bsdsEntries": sum(1 for e in EXAM_TEMPLATE_ENTRIES if "BSDS" in e["programs"]),
            "finalOnlyEntries": sum(1 for e in EXAM_TEMPLATE_ENTRIES if e["applicability"] == "final-only"),
        },
        "entries": EXAM_TEMPLATE_ENTRIES,
    }

    # Build Markdown Audit Report
    audit_lines = [
        "# Spring 2027 Pre-Advising Extraction & Verification Audit",
        "",
        "## Sources Inspected",
        f"- **Course Offerings & Prerequisites (BSCSE)**: `{OFFERING_PDF.name}` (5 pages, vector text + tables; visually verified across all 5 pages).",
        f"- **Authoritative Revised Exam Template (BSCSE & BSDS)**: `{EXAM_PDF.name}` (2 scanned image pages, 0-character text layer; visually verified across both pages).",
        "",
        "## Summary Counts",
        f"- BSCSE Offering raw rows (incl. 8 placeholder rows `GED OPT1..3`, `CSE ****`): **{len(OFFERING_ROWS) + len(PLACEHOLDER_SLOTS)}**",
        f"- Placeholder rows preserved separately (`placeholderSlots`): **{len(PLACEHOLDER_SLOTS)}**",
        f"- Deduplicated BSCSE Offering courses: **{courses_payload['counts']['offeringDeduplicatedCourses']}** ({len(duplicate_offering_codes)} duplicate course-major appearances merged: {', '.join(duplicate_offering_codes)})",
        f"- Exam Template entries (course-level): **{len(EXAM_TEMPLATE_ENTRIES)}** ({exams_payload['counts']['bscseEntries']} BSCSE, {exams_payload['counts']['bsdsEntries']} BSDS, {exams_payload['counts']['finalOnlyEntries']} marked `(Only Final Exam)`)",
        f"- BSCSE courses on Exam Template absent from BSCSE Offering PDF: **{len(template_bscse_missing_from_offering)}** (`{', '.join(template_bscse_missing_from_offering)}`)",
        f"- BSDS-only courses on Exam Template (no offering/prerequisite source available): **{len(bsds_exam_only_codes)}**",
        f"- Offering Day/Slot vs Template Day/Slot disagreements across matched courses: **{len(offering_exam_slot_mismatches)}**",
        "",
        "## Verified Source Discrepancies & Anomalies (Flagged, Not Silently Altered)",
        "",
        "### 1. Final-Only Courses Omitted in BSCSE Offering PDF",
        f"The Revised Exam Template explicitly marks **{len(final_only_mismatches)}** BSCSE offering courses as `(Only Final Exam)`, whereas `BSCSE-Course-Offering-Spring-27_Searchable.pdf` prints their Day and Slot without a Final-only indicator:",
        *[f"- `{code}`" for code in final_only_mismatches],
        "",
        "Plus 4 BSDS courses marked `(Only Final Exam)` on the template: `DS 4123`, `DS 4213`, `DS 3120`, `DS 4115`.",
        "**Resolution**: The Revised Exam Template is authoritative; these courses are flagged `examApplicability: \"final-only\"` and excluded from Mid Exam clash detection.",
        "",
        "### 2. Suspicious Self-Prerequisite in BSCSE Offering PDF",
        *[f"- `{code}` (`VLSI Design`) lists `{code}` as its own prerequisite in `BSCSE-Course-Offering-Spring-27_Searchable.pdf`." for code in self_prereqs],
        "**Resolution**: Preserved faithfully in `prerequisiteRaw` and flagged with `self-prerequisite-in-pdf` for UI warning instead of silently editing the curriculum.",
        "",
        "### 3. Co-listed Trimester Prerequisite (`CSE 4531`)",
        "- `CSE 4531` (*Computer Security*) is placed in **Trimester 10** while listing `CSE 4509` (*Operating Systems*, also in **Trimester 10**) and `CSE 3711` as prerequisites.",
        "",
        "### 4. Alternative-Trimester Note vs Exam Template Presence",
        *[f"- `{code}` carries the Offering PDF note *\"It will be offered in Alternative Trimester\"*, yet appears on the Revised Exam Template." for code in alt_trimester_in_template],
        "**Resolution**: Flagged with `alternativeTrimester: true` and `alternative-trimester-present-on-exam-template` warning in the UI.",
        "",
        "### 5. Exam Template BSCSE Courses Missing from BSCSE Offering PDF",
        "- `BDS 1201` (alias `BDS 1202` for BSCSE; Day 6 T1)",
        "- `CSE 4523` (paired with `DS 4523`; Day 4 T3)",
        "- `CSE 4399` (Day 7 T2)",
        "**Resolution**: Included as `Template Only` entries with `credits: null` and `prerequisiteCoverage: \"unavailable\"` so exam clashes can still be checked without inventing credits or prerequisites.",
        "",
        "### 6. BSDS Coverage Boundary",
        "- The Revised Exam Template includes both `BSCSE` and `BSDS` courses (including shared slots such as `CSE 4509 (BSCSE) / CSE 4511 (BSDS)` and `CSE 4889 (BSCSE) / DS 4889 (BSDS)`), whereas `BSCSE-Course-Offering-Spring-27_Searchable.pdf` covers **BSCSE only**.",
        "**Resolution**: BSDS-only courses are included for exam schedule visibility with `prerequisiteCoverage: \"unavailable\"` and an explicit notice that BSDS prerequisites/offerings are incomplete.",
        "",
        "### 7. Title Truncations & Embedded OCR Text-Layer Defects",
        *[f"- {msg}" for msg in pdf_check["ocrAnomaliesObserved"]],
        "- Visually verified short/omitted lab titles in Offering PDF (`CSE 1112`, `CSE 2216`, `CSE 2218`, `CSE 2118`, `CSE 4326`, `MATH 2201`, `SOC 2101`, `IPE 3401`, `CSE 4495`) are kept faithful to the Offering PDF with discrepancy flags; `GED 1005` printed simply as `\"Engineering\"` in the Offering PDF and was corrected to `\"AI Literacy and Prompt Engineering\"`.",
        "",
        "### 8. Exam Timing Note",
        "- Friday exams adjust `T1` (`8:30 AM - 10:30 AM`) and `T2` (`11:00 AM - 1:00 PM`), leaving `T3` unchanged (`2:30 PM - 4:30 PM`). Actual calendar dates/weekdays are intentionally not assigned until the official Spring 2027 dated notice is published.",
        "",
        "### 9. Historical Supplement (Not Officially in Spring 2027 Offering PDF)",
        "- `CSE 4891` (*Data Mining*, 3 credits, Elective for `AI and Data Science` & `Business System Engineering`) is included from Fall 2026 offering records (pages 4-5) with historical major-specific prerequisites (`CSE 4889` for AI and Data Science; `CSE 3811` for Business System Engineering) and Fall 2026 exam slot (`Day 7`, `T1`). It is labeled `Not officially offered yet — based on Fall 2026 data` (`examScheduleConfirmed: false`), and any resulting exam overlaps are shown strictly as potential clashes.",
    ]

    return courses_payload, exams_payload, "\n".join(audit_lines) + "\n"


def main() -> None:
    courses_payload, exams_payload, audit_md = build_datasets()

    OUT_COURSES.parent.mkdir(parents=True, exist_ok=True)
    OUT_AUDIT.parent.mkdir(parents=True, exist_ok=True)

    OUT_COURSES.write_text(json.dumps(courses_payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_EXAMS.write_text(json.dumps(exams_payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    OUT_AUDIT.write_text(audit_md, encoding="utf-8")

    print(
        f"Generated {OUT_COURSES.relative_to(ROOT)} ({courses_payload['counts']['totalCatalogEntries']} catalog entries), "
        f"{OUT_EXAMS.relative_to(ROOT)} ({exams_payload['counts']['totalTemplateEntries']} exam template entries), and "
        f"{OUT_AUDIT.relative_to(ROOT)}."
    )


if __name__ == "__main__":
    main()
