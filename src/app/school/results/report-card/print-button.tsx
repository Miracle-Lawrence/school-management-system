"use client";

type PrintButtonProps = {
  fileName?: string;
};

export default function PrintButton({ fileName }: PrintButtonProps) {
  const handlePrint = () => {
    const originalTitle = document.title;
    document.title = fileName ?? originalTitle;

    window.addEventListener(
      "afterprint",
      () => {
        document.title = originalTitle;
      },
      { once: true },
    );

    window.print();
  };

  return (
    <button
      type="button"
      onClick={handlePrint}
      className="inline-flex items-center justify-center rounded-lg bg-blue-700 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
    >
      Print / Save PDF
    </button>
  );
}