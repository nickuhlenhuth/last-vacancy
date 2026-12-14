// Tiny two-ink illustrations for the supply register. Keep the heavy outer
// shapes readable when prices and disabled rows reduce the contrast.
const stamp = art => '<svg aria-hidden="true" viewBox="0 0 64 44" stroke="#080e19" stroke-width="3" stroke-linejoin="round"><g transform="rotate(-7 32 22)">'+art+'</g></svg>'
export const stamps = {
  ammo: stamp(`
    <path fill="#1758eb" d="M4 10h56v28H4z"/>
    <path fill="#58caff" d="M3 6h58v7H3z"/>
    <path fill="#080e19" d="M13 12h38v26H13z"/>
    <path fill="#fff6cd" stroke="none" d="M17 29V19l2-4h4l2 4v10zm11 0V19l2-4h4l2 4v10zm11 0V19l2-4h4l2 4v10z"/>
    <path fill="#ffbc28" stroke="none" d="M17 31h8v4h-8zm11 0h8v4h-8zm11 0h8v4h-8z"/>`),
  aid: stamp(`
    <path fill="#98adb2" d="M19 13V7l4-4h18l4 4v6h-6V9H25v4z"/>
    <path fill="#f63822" d="M6 15l5-5h42l5 5v20l-5 5H11l-5-5z"/>
    <path fill="#ffbc28" d="M13 10h6v30h-6zm32 0h6v30h-6z"/>
    <path fill="#fff6cf" stroke-width="1.5" d="M28 14h8v7h7v8h-7v7h-8v-7h-7v-8h7z"/>`),
  quick: stamp(`
    <path fill="#77ffdc" d="M6 10h24l-5 6H1zm2 10h16l-5 6H4zm6 10h12l-5 6H9z"/>
    <path fill="#ffb51d" d="M31 3h27L43 17h15L22 42l8-17H16z"/>
    <path fill="#ffefb3" stroke="none" d="M34 6h16L37 17h-9z"/>`),
  armor: stamp(`
    <path fill="#ffbc29" d="M9 9L32 2l23 7-3 17-9 10-11 6-11-6-9-10z"/>
    <path fill="#174d63" d="M16 13l16-5 16 5-2 10-6 7-8 5-8-5-6-7z"/>
    <path fill="#ff5233" stroke-width="1.5" d="M32 17c-7-12-20 1 0 12 20-11 7-24 0-12z"/>`),
  magnet: stamp(`
    <path fill="#ff4226" d="M6 8h11v16a8 8 0 0 0 16 0V8h11v16a19 18 0 0 1-38 0z"/>
    <path fill="#ffecc4" d="M6 6h11v10H6zm27 0h11v10H33z"/>
    <path fill="#74ffdc" d="M40 17l19-6 4 16-19 6z"/>
    <path fill="#ffb21a" stroke-width="2" d="M47 15l6-2 4 16-6 2z"/>`),
}
