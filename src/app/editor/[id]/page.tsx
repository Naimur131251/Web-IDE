import { Suspense } from "react";
import IdeShell from "@/components/ide/IdeShell";

async function ProjectEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <IdeShell mode="cloud" projectId={id} />;
}

export default function ProjectEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-dvh items-center justify-center bg-[#1e1e1e] text-sm text-slate-400">
          Project load হচ্ছে…
        </div>
      }
    >
      <ProjectEditor params={params} />
    </Suspense>
  );
}
