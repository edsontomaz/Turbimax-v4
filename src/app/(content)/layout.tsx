import { Sidebar } from "@/components/application/navbar/Sidebar";

export default function ContentLayout({ children }: { children: React.ReactNode }) {
  return <Sidebar>{children}</Sidebar>;
}