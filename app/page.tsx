import { SiteHeader } from "@/components/SiteHeader";
import { DownloaderWorkspace } from "@/components/DownloaderWorkspace";
import { PlatformMarquee } from "@/components/PlatformMarquee";
import { EditorialBento } from "@/components/EditorialBento";
import { CapabilityMatrix } from "@/components/CapabilityMatrix";
import { WorkflowSequence } from "@/components/WorkflowSequence";
import { SiteFooter } from "@/components/SiteFooter";

export default function HomePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <SiteHeader />
      <main className="flex-1">
        <DownloaderWorkspace />
        <PlatformMarquee />
        <EditorialBento />
        <CapabilityMatrix />
        <WorkflowSequence />
      </main>
      <SiteFooter />
    </div>
  );
}
