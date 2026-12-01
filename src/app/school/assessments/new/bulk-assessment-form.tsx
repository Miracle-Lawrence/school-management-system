"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type ClassOption = {
  id: number;
  name: string;
};

type SubjectOption = {
  id: number;
  name: string;
};

type AssignmentOption = {
  classId: number;
  subjectId: number;
};

type TermOption = {
  id: number;
  name: string;
  sessionName: string;
};

const assessmentTypes = [
  "ASSIGNMENT",
  "TEST",
  "CA",
  "EXAM",
  "PROJECT",
  "PRACTICAL",
  "OTHER",
] as const;

type AssessmentType = (typeof assessmentTypes)[number];

type AssessmentCategoryOption = {
  id: number;
  name: string;
  type: AssessmentType;
  displayOrder: number;
};

type CategorySettings = {
  title: string;
  maxScore: string;
  weight: string;
};

type BulkAssessmentFormProps = {
  classes: ClassOption[];
  subjects: SubjectOption[];
  assignments: AssignmentOption[];
  terms: TermOption[];
  categories: AssessmentCategoryOption[];
};

export default function BulkAssessmentForm({
  classes,
  subjects,
  assignments,
  terms,
  categories,
}: BulkAssessmentFormProps) {
  const router = useRouter();

  const [classId, setClassId] = useState("");
  const [termId, setTermId] = useState("");
  const [type, setType] = useState<AssessmentType>("CA");
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<number[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [categorySettings, setCategorySettings] = useState<
    Record<number, CategorySettings>
  >({});
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableSubjects = useMemo(() => {
    const assignedIds = new Set(
      assignments
        .filter((assignment) => String(assignment.classId) === classId)
        .map((assignment) => assignment.subjectId),
    );

    return subjects.filter((subject) => assignedIds.has(subject.id));
  }, [assignments, classId, subjects]);

  const availableCategories = useMemo(
    () =>
      categories
        .filter((category) => category.type === type)
        .sort(
          (a, b) =>
            a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
        ),
    [categories, type],
  );

  const selectedCategories = useMemo(
    () =>
      availableCategories.filter((category) =>
        selectedCategoryIds.includes(category.id),
      ),
    [availableCategories, selectedCategoryIds],
  );

  const totalAssessments =
    selectedSubjectIds.length * selectedCategories.length;

  function handleClassChange(value: string) {
    setClassId(value);
    setSelectedSubjectIds([]);
  }

  function handleTypeChange(value: string) {
    setType(value as AssessmentType);
    setSelectedCategoryIds([]);
    setCategorySettings({});
  }

  function toggleSubject(subjectId: number) {
    setSelectedSubjectIds((current) =>
      current.includes(subjectId)
        ? current.filter((id) => id !== subjectId)
        : [...current, subjectId],
    );
  }

  function toggleCategory(category: AssessmentCategoryOption) {
    if (selectedCategoryIds.includes(category.id)) {
      setSelectedCategoryIds((current) =>
        current.filter((id) => id !== category.id),
      );
      return;
    }

    setCategorySettings((settings) => ({
      ...settings,
      [category.id]: {
        title: category.name,
        maxScore: "20",
        weight: "1",
      },
    }));

    setSelectedCategoryIds((current) =>
      current.includes(category.id) ? current : [...current, category.id],
    );
  }

  function updateCategorySetting(
    categoryId: number,
    field: keyof CategorySettings,
    value: string,
  ) {
    setCategorySettings((current) => ({
      ...current,
      [categoryId]: {
        title:
          current[categoryId]?.title ??
          categories.find((category) => category.id === categoryId)?.name ??
          "",
        maxScore: current[categoryId]?.maxScore ?? "20",
        weight: current[categoryId]?.weight ?? "1",
        [field]: value,
      },
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!classId || !termId) {
      setError("Please select a class and academic term.");
      return;
    }

    if (selectedSubjectIds.length === 0) {
      setError("Select at least one subject.");
      return;
    }

    if (selectedCategories.length === 0) {
      setError("Select at least one assessment category.");
      return;
    }

    const configuredCategories = selectedCategories.map((category) => {
      const settings = categorySettings[category.id];
      const maxScore = Number(settings?.maxScore);
      const weight = Number(settings?.weight);
      const title = settings?.title.trim() ?? "";

      return {
        assessmentCategoryId: category.id,
        title,
        maxScore,
        weight,
      };
    });

    if (
      configuredCategories.some(
        (category) =>
          category.title.length < 2 ||
          category.title.length > 100 ||
          !Number.isFinite(category.maxScore) ||
          category.maxScore <= 0 ||
          !Number.isFinite(category.weight) ||
          category.weight <= 0,
      )
    ) {
      setError(
        "Check each category title, maximum score, and weight. All must be valid.",
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/school/assessments/bulk", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          classId: Number(classId),
          subjectIds: selectedSubjectIds,
          termId: Number(termId),
          type,
          categories: configuredCategories,
          date,
          description: description.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Unable to create the assessments.",
        );
      }

      router.push("/school/assessments");
      router.refresh();
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : "Something went wrong while creating the assessments.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
    >
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="bulk-class"
            className="text-sm font-medium text-gray-700"
          >
            Class *
          </label>
          <select
            id="bulk-class"
            value={classId}
            onChange={(event) => handleClassChange(event.target.value)}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Select class</option>
            {classes.map((schoolClass) => (
              <option key={schoolClass.id} value={schoolClass.id}>
                {schoolClass.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label
            htmlFor="bulk-term"
            className="text-sm font-medium text-gray-700"
          >
            Academic Term *
          </label>
          <select
            id="bulk-term"
            value={termId}
            onChange={(event) => setTermId(event.target.value)}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            <option value="">Select active term</option>
            {terms.map((term) => (
              <option key={term.id} value={term.id}>
                {term.sessionName} - {term.name}
              </option>
            ))}
          </select>
          {terms.length === 0 && (
            <p className="text-xs text-amber-600">
              No active academic term is available.
            </p>
          )}
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label
            htmlFor="bulk-type"
            className="text-sm font-medium text-gray-700"
          >
            Assessment Type *
          </label>
          <select
            id="bulk-type"
            value={type}
            onChange={(event) => handleTypeChange(event.target.value)}
            required
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          >
            {assessmentTypes.map((assessmentType) => (
              <option key={assessmentType} value={assessmentType}>
                {assessmentType.replace("_", " ")}
              </option>
            ))}
          </select>
        </div>
      </div>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">
            Select Subjects *
          </h2>
          <p className="text-xs text-gray-500">
            Only subjects assigned to the selected class are shown.
          </p>
        </div>

        {!classId ? (
          <p className="rounded-lg bg-gray-50 p-4 text-sm text-gray-500">
            Select a class to see its assigned subjects.
          </p>
        ) : availableSubjects.length === 0 ? (
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700">
            No subjects have been assigned to this class.
          </p>
        ) : (
          <div className="grid gap-2 rounded-lg border border-gray-200 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {availableSubjects.map((subject) => (
              <label
                key={subject.id}
                className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selectedSubjectIds.includes(subject.id)}
                  onChange={() => toggleSubject(subject.id)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                {subject.name}
              </label>
            ))}
          </div>
        )}

        {classId && availableSubjects.length > 0 && (
          <div className="flex flex-wrap gap-3 text-xs">
            <button
              type="button"
              onClick={() =>
                setSelectedSubjectIds(
                  availableSubjects.map((subject) => subject.id),
                )
              }
              className="font-medium text-blue-600 hover:text-blue-700"
            >
              Select all
            </button>
            <button
              type="button"
              onClick={() => setSelectedSubjectIds([])}
              className="font-medium text-gray-500 hover:text-gray-700"
            >
              Clear selection
            </button>
            <span className="text-gray-500">
              {selectedSubjectIds.length} selected
            </span>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-semibold text-gray-900">
            Select Assessment Categories *
          </h2>
          <p className="text-xs text-gray-500">
            Choose the configured categories that belong to this assessment
            type.
          </p>
        </div>

        {availableCategories.length === 0 ? (
          <p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-700">
            No active categories are configured for this assessment type.
          </p>
        ) : (
          <div className="grid gap-2 rounded-lg border border-gray-200 p-4 sm:grid-cols-2">
            {availableCategories.map((category) => (
              <label
                key={category.id}
                className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <input
                  type="checkbox"
                  checked={selectedCategoryIds.includes(category.id)}
                  onChange={() => toggleCategory(category)}
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                {category.name}
              </label>
            ))}
          </div>
        )}
      </section>

      {selectedCategories.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-900">
              Configure Each Category
            </h2>
            <p className="text-xs text-gray-500">
              These settings will be applied to every selected subject for the
              corresponding category.
            </p>
          </div>

          <div className="space-y-4">
            {selectedCategories.map((category) => {
              const settings = categorySettings[category.id] ?? {
                title: category.name,
                maxScore: "20",
                weight: "1",
              };

              return (
                <div
                  key={category.id}
                  className="space-y-3 rounded-lg border border-gray-200 p-4"
                >
                  <h3 className="text-sm font-semibold text-gray-800">
                    {category.name}
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1 sm:col-span-3">
                      <label
                        htmlFor={`bulk-title-${category.id}`}
                        className="text-xs font-medium text-gray-600"
                      >
                        Assessment Title *
                      </label>
                      <input
                        id={`bulk-title-${category.id}`}
                        type="text"
                        value={settings.title}
                        onChange={(event) =>
                          updateCategorySetting(
                            category.id,
                            "title",
                            event.target.value,
                          )
                        }
                        maxLength={100}
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`bulk-score-${category.id}`}
                        className="text-xs font-medium text-gray-600"
                      >
                        Maximum Score *
                      </label>
                      <input
                        id={`bulk-score-${category.id}`}
                        type="number"
                        min="0.01"
                        step="any"
                        value={settings.maxScore}
                        onChange={(event) =>
                          updateCategorySetting(
                            category.id,
                            "maxScore",
                            event.target.value,
                          )
                        }
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>

                    <div className="space-y-1">
                      <label
                        htmlFor={`bulk-weight-${category.id}`}
                        className="text-xs font-medium text-gray-600"
                      >
                        Assessment Weight *
                      </label>
                      <input
                        id={`bulk-weight-${category.id}`}
                        type="number"
                        min="0.01"
                        step="any"
                        value={settings.weight}
                        onChange={(event) =>
                          updateCategorySetting(
                            category.id,
                            "weight",
                            event.target.value,
                          )
                        }
                        required
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="bulk-date"
            className="text-sm font-medium text-gray-700"
          >
            Assessment Date
          </label>
          <input
            id="bulk-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="space-y-2 sm:col-span-2">
          <label
            htmlFor="bulk-description"
            className="text-sm font-medium text-gray-700"
          >
            Description
          </label>
          <textarea
            id="bulk-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            rows={3}
            maxLength={500}
            placeholder="Optional assessment instructions..."
            className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
          />
        </div>
      </section>

      <div className="rounded-lg border border-blue-100 bg-blue-50 p-4">
        <p className="text-sm font-semibold text-blue-900">
          {totalAssessments} assessment
          {totalAssessments === 1 ? "" : "s"} will be created
        </p>
        <p className="mt-1 text-xs text-blue-800">
          {selectedSubjectIds.length} subject
          {selectedSubjectIds.length === 1 ? "" : "s"} ×{" "}
          {selectedCategories.length} categor
          {selectedCategories.length === 1 ? "y" : "ies"}
        </p>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-5 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={() => router.push("/school/assessments/new")}
          className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
        >
          Back
        </button>

        <button
          type="submit"
          disabled={
            isSubmitting ||
            terms.length === 0 ||
            totalAssessments === 0
          }
          className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting
            ? "Creating assessments..."
            : `Create ${totalAssessments} Assessment${totalAssessments === 1 ? "" : "s"}`}
        </button>
      </div>
    </form>
  );
}