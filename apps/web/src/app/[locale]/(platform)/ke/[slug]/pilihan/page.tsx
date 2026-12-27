import { DestinationPage, type DestinationProps, destinationMetadata } from "@/features/destination/destination-page"

export const generateMetadata = destinationMetadata

export default async function Page({ params, searchParams }: DestinationProps & Pick<PageProps<"/[locale]/ke/[slug]/pilihan">, "searchParams">) {
  const [{ slug }, choice] = await Promise.all([params, searchParams])
  return <DestinationPage slug={slug} choice={choice} />
}
