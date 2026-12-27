import type { Metadata } from "next";
import { ResetPasswordView } from "@/components/AccountRecovery";

export const metadata: Metadata = {
  title: "Criar nova senha | CoreUp",
  robots: { index: false }
};

export default function Page() {
  return <ResetPasswordView />;
}
