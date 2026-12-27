import { CoreUpApp } from "@/components/CoreUpApp";
import { canSendEmail } from "@/lib/email";
import { exerciseList } from "@/lib/exercises";

export default function Home() {
  return <CoreUpApp emailEnabled={canSendEmail()} exercises={exerciseList} />;
}
