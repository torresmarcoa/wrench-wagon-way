import RequestLibradorWizard from "./RequestLibradorWizard";
import { BottomNav } from "@/components/BottomNav";

export default function Emergency() {
  return (
    <>
      <RequestLibradorWizard emergency />
      <BottomNav hideSOS />
    </>
  );
}
