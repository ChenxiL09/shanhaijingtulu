const anchor = (x: number, y: number, scale: number, rotate: number) => ({ x, y, scale, rotate })
export type Anchor = ReturnType<typeof anchor>
const rig = (headAnchor: Anchor, tailAnchor: Anchor, wingAnchor: Anchor, ink: string) => ({
  headAnchor,
  tailAnchor,
  wingAnchor,
  ink,
})
export const skeletons: Record<string, ReturnType<typeof rig>> = {
  sheep: rig(anchor(433, 158, 0.96, -3), anchor(171, 198, 1, 6), anchor(321, 167, 0.96, 2), '#bca382'),
  horse: rig(anchor(443, 149, 0.9, -6), anchor(174, 181, 1, -4), anchor(311, 174, 0.94, -6), '#d4c4a6'),
  serpent: rig(anchor(441, 149, 1.04, -5), anchor(167, 191, 1, 2), anchor(317, 163, 1, 3), '#994e35'),
  turtle: rig(anchor(439, 195, 0.86, 6), anchor(164, 216, 0.85, -16), anchor(304, 180, 0.87, 9), '#60756b'),
  beast: rig(anchor(436, 158, 0.98, 4), anchor(170, 182, 0.98, 3), anchor(302, 163, 1, 3), '#c58c4d'),
  obsidian: rig(anchor(441, 160, 1.05, 5), anchor(164, 183, 0.96, 1), anchor(308, 169, 1.02, 6), '#695244'),
  dragon: rig(anchor(448, 147, 1.04, -7), anchor(167, 179, 0.98, -1), anchor(324, 151, 1.07, -2), '#418191'),
  basilisk: rig(anchor(439, 147, 0.99, -4), anchor(175, 179, 1.04, 4), anchor(310, 152, 1.05, 2), '#76666a'),
  iron: rig(anchor(445, 187, 0.93, 4), anchor(169, 211, 0.9, -9), anchor(305, 167, 0.97, 7), '#a5844e'),
  jadeShell: rig(
    anchor(440, 164, 0.92, -2),
    anchor(170, 204, 0.88, -7),
    anchor(302, 159, 0.97, 1),
    '#45887a',
  ),
  blaze: rig(anchor(444, 152, 1.08, 3), anchor(174, 183, 1.06, 5), anchor(311, 166, 1.08, 3), '#ab482b'),
  rot: rig(anchor(444, 158, 0.85, 8), anchor(169, 180, 0.89, -5), anchor(317, 180, 0.88, 3), '#897563'),
}
export const feet: Record<string, [number, number, number, number]> = {
  sheep: [153, 332, 342, 334],
  horse: [154, 339, 353, 340],
  serpent: [153, 335, 345, 338],
  turtle: [160, 331, 354, 335],
  beast: [156, 337, 351, 339],
  obsidian: [151, 339, 350, 342],
  dragon: [161, 332, 355, 335],
  basilisk: [158, 335, 355, 336],
  iron: [161, 329, 355, 332],
  jadeShell: [158, 345, 352, 345],
  blaze: [160, 347, 354, 347],
  rot: [155, 344, 348, 347],
}

export const jointByAxis = { head: 'neck', body: 'body', tail: 'tail', wing: 'wing', aura: 'aura' } as const
