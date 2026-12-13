import './globals.css';
import type { Metadata, Viewport } from 'next';
import { Inter, Source_Serif_4 } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { getSiteConfig } from '@/data/site-config';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { AnnouncementBanner } from '@/components/announcement/announcement-banner';
import { isAnnouncementLive, readAnnouncement } from '@/lib/announcement-store';

const inter = Inter({ subsets: ['latin'], display: 'swap' });
const serif = Source_Serif_4({ subsets: ['latin'], display: 'swap', variable: '--font-serif' });

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // The site has a light design only; stops browsers' forced dark modes from inverting it.
  colorScheme: 'light',
  themeColor: '#0b1e32',
};

export async function generateMetadata(): Promise<Metadata> {
  const siteConfig = await getSiteConfig();

  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || 'https://aarishkhan.vercel.app'),
    title: {
      default: `${siteConfig.name} | ${siteConfig.title}`,
      template: `%s | ${siteConfig.name}`,
    },
    description: siteConfig.headline,
    authors: [{ name: siteConfig.name }],
    // Stops iOS Safari and Edge turning years, counts and IDs into phone, email or map links.
    formatDetection: { telephone: false, email: false, address: false },
    keywords: [siteConfig.name, 'Aarish Khan', 'Biomedical Engineering and Sciences', 'Community-Driven Engineering', 'Bispecific Antibody', 'University at Buffalo Honors College', 'Biomedical Engineering', 'Computational Biology', 'Cancer Immunotherapy', 'Genomics', 'Computational Genetics', 'Synthetic Biology', 'Biomedical Engineering Student'],

    openGraph: {
      title: `${siteConfig.name} | ${siteConfig.title}`,
      description: siteConfig.headline,
      type: 'website',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${siteConfig.name} | ${siteConfig.title}`,
      description: siteConfig.headline,
    },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const announcement = await readAnnouncement();

  return (
    <html lang="en">
      <body className={`${inter.className} ${serif.variable}`}>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-brand-dark focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
          >
            Skip to main content
          </a>
          {announcement && isAnnouncementLive(announcement) && <AnnouncementBanner id={announcement.id} message={announcement.message} link={announcement.link} createdAt={announcement.createdAt} />}
          <Navbar />
          <main id="main">{children}</main>
          <Footer />
        </div>
        <Analytics />
      </body>
    </html>
  );
}
