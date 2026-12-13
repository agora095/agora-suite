import Page from "@/modules/courses/pages/course-page";

export default function Route({
  params,
}: {
  params: Promise<{ courseId: string }>;
}) {
  return <Page params={params} />;
}
