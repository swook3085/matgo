export interface IMission {
  id: string;
  label: string;
  /** 이 카드들을 모두 먹으면 달성 */
  ids: number[];
  /** 2~4 */
  mul: number;
}

export const MISSIONS: Omit<IMission, "mul">[] = [
  { id: "gwang-1-3", label: "송학·벚꽃 광", ids: [0, 8] },
  { id: "gwang-3-8", label: "벚꽃·공산 광", ids: [8, 28] },
  { id: "gwang-8-11", label: "공산·오동 광", ids: [28, 40] },
  { id: "hongdan", label: "홍단", ids: [1, 5, 9] },
  { id: "cheongdan", label: "청단", ids: [21, 33, 37] },
  { id: "chodan", label: "초단", ids: [13, 17, 25] },
  { id: "godori", label: "고도리", ids: [4, 12, 29] },
  { id: "rain", label: "비광·제비", ids: [44, 45] },
  { id: "ssangpi", label: "오동·비 쌍피", ids: [41, 47] },
  { id: "deer-boar", label: "사슴·멧돼지", ids: [36, 24] },
];

export const MISSION_MULS = [2, 3, 4];

export function pickMission(rnd: () => number): IMission {
  const m = MISSIONS[Math.floor(rnd() * MISSIONS.length)];
  return {
    ...m,
    ids: [...m.ids],
    mul: MISSION_MULS[Math.floor(rnd() * MISSION_MULS.length)],
  };
}
