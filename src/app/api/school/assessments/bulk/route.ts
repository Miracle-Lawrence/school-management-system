import { NextResponse } from "next/server";

import { requireApiRole } from "@/lib/auth/authorization";
import { createAssessmentsBulk } from "@/lib/services/assessment.service";
import { bulkCreateAssessmentsSchema } from "@/lib/validation/assessment";

export async function POST(request: Request) {
  try {
    const session = await requireApiRole(["SCHOOL_OWNER", "SCHOOL_ADMIN"]);

    if (session instanceof NextResponse) {
      return session;
    }

    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    if (
      session.user.role !== "SCHOOL_OWNER" &&
      session.user.role !== "SCHOOL_ADMIN"
    ) {
      return NextResponse.json({ error: "Forbidden." }, { status: 403 });
    }

    const schoolId = session.user.schoolId;

    if (!schoolId) {
      return NextResponse.json(
        { error: "School context is required." },
        { status: 400 },
      );
    }

    const createdById = Number(session.user.id);

    if (!Number.isInteger(createdById) || createdById <= 0) {
      return NextResponse.json(
        { error: "Invalid user account." },
        { status: 400 },
      );
    }

    const body = await request.json();
    const validation = bulkCreateAssessmentsSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          error: "Please correct the bulk assessment details.",
          issues: validation.error.flatten(),
        },
        { status: 400 },
      );
    }

    const data = validation.data;

    const assessments = await createAssessmentsBulk({
      schoolId,
      classId: data.classId,
      subjectIds: data.subjectIds,
      termId: data.termId,
      createdById,
      type: data.type,
      categories: data.categories,
      date: data.date || undefined,
      description: data.description || undefined,
    });

    return NextResponse.json(
      {
        message: `${assessments.length} assessments created successfully.`,
        count: assessments.length,
        assessments,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Bulk assessment creation error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create assessments.",
      },
      { status: 400 },
    );
  }
}