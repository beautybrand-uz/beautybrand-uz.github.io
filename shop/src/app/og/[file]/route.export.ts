export { GET } from "@/lib/og";

export const dynamic = "force-static";
export const generateStaticParams = () => [{ file: "ru.jpg" }, { file: "uz.jpg" }];
