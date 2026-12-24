import SegmentBar from "./SegmentBar";
import { questProgress } from "@/lib/quests";
import type { Quest } from "@/lib/types";

// A quest's name and progress bar. Display only: the Guild Hall shows
// just this, and QuestCard adds the buttons underneath.
export default function QuestBar({ quest }: { quest: Quest }) {
  const progress = questProgress(quest);

  return (
    <SegmentBar
      icon={progress.done ? "trophy" : quest.icon} // a finished quest earns the trophy
      name={quest.name}
      filled={progress.filled}
      tone={progress.done ? "full" : "good"}
      label={`${quest.name} quest`}
      now={quest.savedCents}
      max={quest.targetCents}
      text={progress.text}
      strongText={progress.done}
    />
  );
}
