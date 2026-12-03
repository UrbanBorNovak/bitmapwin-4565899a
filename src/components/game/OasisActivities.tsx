import { DropHud } from "./DropHud";
import { ShardRaidHud } from "./ShardRaidHud";
import { ClassSkillBar } from "./ClassSkillBar";
import { RacePicker } from "./RacePicker";
import { AdrenalineBot } from "./AdrenalineBot";

export function OasisActivities() {
  return <><DropHud /><ShardRaidHud /><ClassSkillBar /><RacePicker /><AdrenalineBot /></>;
}