import {
  DoorOpen,
  Coffee,
  BriefcaseMedical,
  FireExtinguisher,
  BrushCleaning,
  FlaskConical,
  HardHat,
} from "lucide-react";

const topicIcons = [
  DoorOpen,
  Coffee,
  BriefcaseMedical,
  FireExtinguisher,
  BrushCleaning,
  FlaskConical,
  HardHat,
];

export function CheckIndex({ number, observation }: { number: number; observation: boolean }) {
  const Icon = observation && topicIcons[number - 1];
  return Icon ? (
    <span className="cdm-icon" title={"Check " + number}>
      <Icon aria-hidden />
      <span className="sr-only">{number}. </span>
    </span>
  ) : (
    <span className="check-number">{String(number).padStart(2, "0")}</span>
  );
}
