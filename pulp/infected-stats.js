// Uniform scale above the motion rig keeps its joints, stride and hit surface together.
const regular = { headshots: 1, attackDamage: 20 }
const strong = { headshots: 3, attackDamage: 40 }
const enlargement = 1.2

export const infectedStats = {
  clerk: { ...strong, scale: 1.085 * enlargement },
  waitress: { ...strong, scale: 0.987 * enlargement },
  male: { ...regular, scale: 1.065 },
  female: { ...regular, scale: 0.975 },
}
