export default function CountUp({ value, format = (number) => number }) {
  return format(value);
}
