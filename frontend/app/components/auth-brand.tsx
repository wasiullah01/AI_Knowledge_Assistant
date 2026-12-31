import Image from "next/image";
import Link from "next/link";

export function AuthBrand() {
  return (
    <Link className="brand" href="/" aria-label="DocuTrace home">
      <Image
        className="brand-logo"
        src="/docu-logo.png"
        alt="DocuTrace"
        width={478}
        height={392}
        priority
      />
    </Link>
  );
}
