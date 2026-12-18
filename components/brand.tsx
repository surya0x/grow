import Image from 'next/image';
import Link from 'next/link';

export function Brand() {
  return <Link href="/" className="brand" aria-label="Grow Learning Center — Beranda">
    <Image src="/grow-logo.svg" width={45} height={42} alt="" />
    <span><strong>Grow</strong> Learning Center</span>
  </Link>;
}
