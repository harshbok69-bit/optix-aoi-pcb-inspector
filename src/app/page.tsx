import { Navbar } from "@/components/Navbar";
import { PcbHeroBanner } from "@/components/PcbHeroBanner";
import { DefectTaxonomySection } from "@/components/archive/DefectTaxonomySection";
import { YoloBenchmarksSection } from "@/components/archive/YoloBenchmarksSection";
import { VisionPipelineSection } from "@/components/archive/VisionPipelineSection";
import { ArchiveLookupFooter } from "@/components/archive/ArchiveLookupFooter";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-transparent">
      <Navbar />
      <main className="pt-[76px]">
        <PcbHeroBanner />
        <DefectTaxonomySection />
        <YoloBenchmarksSection />
        <VisionPipelineSection />
        <ArchiveLookupFooter />
      </main>
    </div>
  );
}
