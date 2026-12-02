import { HomeView } from "@/components/home-view";
import "./public-layout.css";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  return (
    <HomeView
      authError={Boolean(query.auth_error)}
      dataDeleted={Boolean(query.data_deleted)}
    />
  );
}
