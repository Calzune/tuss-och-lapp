// Deterministiska sin/cos. Math.sin/cos får skilja sig mellan webbläsare
// (Safari/Chrome), och då skulle de två mobilernas spelvärldar glida isär.
// Här används bara + - * som är exakt likadana överallt.
export const PI = 3.141592653589793;
export const TAU = 6.283185307179586;

export function wrap(a) {
  while (a > PI) a -= TAU;
  while (a < -PI) a += TAU;
  return a;
}

export function dsin(a) {
  a = wrap(a);
  if (a > PI / 2) a = PI - a;
  else if (a < -PI / 2) a = -PI - a;
  const x = a * a;
  return a * (1 + x * (-1 / 6 + x * (1 / 120 + x * (-1 / 5040 + x * (1 / 362880 + x * (-1 / 39916800 + x / 6227020800))))));
}

export function dcos(a) {
  return dsin(a + PI / 2);
}
