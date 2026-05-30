import { notFound } from "next/navigation";
import { getWorker } from "../../../_data/workers";
import { WorkBench } from "./WorkBench";

export default async function WorkPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const worker = getWorker(id);
  if (!worker) {
    notFound();
  }

  return <WorkBench worker={worker} />;
}
