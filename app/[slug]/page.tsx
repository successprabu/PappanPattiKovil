import Site from "../Site";
import { routes, type Slug } from "../routes";
export const dynamicParams = false;
export function generateStaticParams() {
  return routes.map((slug) => ({ slug }));
}
export default async function Page({
  params,
}: {
  params: Promise<{ slug: Slug }>;
}) {
  return <Site slug={(await params).slug} />;
}
