import { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import {
  UsersIcon,
  AwardIcon,
  ShieldCheckIcon,
  HeartHandshakeIcon,
  MapPinIcon,
  PhoneIcon,
  CalendarIcon
} from '@/components/Icons';
import { OFFICIAL_HELPLINE } from '@/constants/helpline';

export const metadata: Metadata = {
  title: 'About Us & Editorial Mission | Ek Duje Ke Liye',
  description:
    'Learn about Ek Duje Ke Liye, founded by Mr. Manish Vaghasiya. Dedicated to strengthening couple relationships, marital harmony, and pre-marital wisdom through 23+ housefull seminars across Gujarat.',
  openGraph: {
    title: 'About Us | Ek Duje Ke Liye',
    description:
      'A special interactive couple program initiative led by Mr. Manish Vaghasiya across Surat, Ahmedabad, and Gujarat.',
    type: 'website'
  },
  alternates: {
    canonical: '/about'
  }
};

export default function AboutPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    name: 'About Ek Duje Ke Liye',
    description:
      'Official about page and editorial mission of Ek Duje Ke Liye and founder Mr. Manish Vaghasiya.',
    mainEntity: {
      '@type': 'Organization',
      name: 'Ek Duje Ke Liye',
      founder: {
        '@type': 'Person',
        name: 'Mr. Manish Vaghasiya',
        jobTitle: 'Founder & Senior Relationship Mentor'
      },
      url: process.env.NEXT_PUBLIC_SITE_URL || 'https://ekdujekeliye.in',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Surat',
        addressRegion: 'Gujarat',
        addressCountry: 'IN'
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 font-sans selection:bg-rose-500/20 selection:text-rose-900">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Header */}
      <header className="py-4 px-6 md:px-12 border-b border-stone-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-40 shadow-xs">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <Link href="/" className="flex items-center gap-3 group">
            <Image
              src="/logo.png"
              alt="Ek Duje Ke Liye Logo"
              width={38}
              height={38}
              style={{ width: 'auto' }}
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <div>
              <span className="text-base sm:text-lg font-black tracking-tight text-stone-900 uppercase block leading-tight">
                Ek Duje Ke Liye
              </span>
              <span className="text-[10px] tracking-wider text-rose-700 font-bold uppercase block leading-none">
                by Mr. Manish Vaghasiya
              </span>
            </div>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/blog"
              className="text-xs font-bold text-stone-600 hover:text-rose-700 px-3 py-1.5 rounded-lg hover:bg-stone-100 transition-colors"
            >
              Blog
            </Link>
            <Link
              href="/"
              className="text-xs text-rose-700 hover:text-rose-800 font-bold border border-stone-300 hover:bg-stone-100 px-3.5 py-1.5 rounded-xl transition-all shadow-xs"
            >
              ← Home
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-12 sm:pt-16 pb-10 px-6 md:px-12 max-w-5xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-900 text-xs font-extrabold uppercase tracking-wider mb-4">
          <AwardIcon className="w-4 h-4 text-rose-700" />
          <span>Our Vision &amp; Heritage</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black font-serif text-stone-950 tracking-tight leading-tight mb-6">
          Nurturing Unbreakable Trust, Communication, and Lifelong Love in Indian Marriages.
        </h1>
        <p className="text-base sm:text-lg text-stone-600 leading-relaxed max-w-3xl">
          <strong>Ek Duje Ke Liye</strong> is a dedicated couple education initiative founded and led by <strong>Mr. Manish Vaghasiya</strong>. Combining psychological insight, Indian cultural traditions, and practical relationship exercises, we empower married, engaged, and courting couples to thrive together.
        </p>
      </section>

      {/* Key Milestone Metrics */}
      <section className="px-6 md:px-12 max-w-5xl mx-auto mb-14">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 sm:p-8 bg-white border border-stone-200/90 rounded-2xl shadow-xs">
          <div className="text-center p-3 border-r border-stone-100 last:border-r-0">
            <span className="text-2xl sm:text-3xl font-black font-serif text-rose-700 block">24</span>
            <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider mt-1 block">Documented Seminars</span>
          </div>
          <div className="text-center p-3 border-r border-stone-100 last:border-r-0">
            <span className="text-2xl sm:text-3xl font-black font-serif text-stone-900 block">10,000+</span>
            <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider mt-1 block">Couples Reached</span>
          </div>
          <div className="text-center p-3 border-r border-stone-100 last:border-r-0">
            <span className="text-2xl sm:text-3xl font-black font-serif text-amber-700 block">6+</span>
            <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider mt-1 block">Major Cities in Gujarat</span>
          </div>
          <div className="text-center p-3">
            <span className="text-2xl sm:text-3xl font-black font-serif text-emerald-700 block">100%</span>
            <span className="text-xs text-stone-500 font-semibold uppercase tracking-wider mt-1 block">Independent &amp; Family-Centric</span>
          </div>
        </div>
      </section>

      {/* Founder Biography (E-E-A-T Foundation) */}
      <section className="px-6 md:px-12 max-w-5xl mx-auto mb-14">
        <div className="bg-white border border-stone-200/90 rounded-3xl p-6 sm:p-10 md:p-12 shadow-xs">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-8">
            <div className="w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden border-2 border-rose-200 p-1.5 bg-stone-50 flex-shrink-0 shadow-xs">
              <img
                src="/logo.png"
                alt="Mr. Manish Vaghasiya"
                className="w-full h-full object-contain"
              />
            </div>
            <div className="flex-1 text-center md:text-left space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-700 block">
                Founder &amp; Keynote Speaker
              </span>
              <h2 className="text-2xl sm:text-3xl font-black font-serif text-stone-950">
                Mr. Manish Vaghasiya
              </h2>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed font-normal">
                With over a decade of dedication to social harmony and family psychology, Mr. Manish Vaghasiya has spearheaded transformational couple workshops across Surat, Ahmedabad, Rajkot, and Mumbai. His seminars demystify the silent frictions in modern marriage—finances, communication barriers, generational expectations, and emotional neglect—replacing them with empathetic dialogue and deep companionship.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3 text-xs font-semibold text-stone-700">
                <span className="inline-flex items-center gap-1.5 bg-stone-50 px-3 py-1 rounded-lg border border-stone-200">
                  <CalendarIcon className="w-3.5 h-3.5 text-rose-600" />
                  <span>10+ Years Mentoring</span>
                </span>
                <span className="inline-flex items-center gap-1.5 bg-stone-50 px-3 py-1 rounded-lg border border-stone-200">
                  <HeartHandshakeIcon className="w-3.5 h-3.5 text-rose-600" />
                  <span>Couples Counselor</span>
                </span>
                <span className="inline-flex items-center gap-1.5 bg-stone-50 px-3 py-1 rounded-lg border border-stone-200">
                  <UsersIcon className="w-3.5 h-3.5 text-rose-600" />
                  <span>Gujarat Tour Leader</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Standards & Integrity */}
      <section className="px-6 md:px-12 max-w-5xl mx-auto mb-16 space-y-6">
        <h2 className="text-2xl font-black font-serif text-stone-950">
          Our Editorial Integrity &amp; Quality Commitment
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center border border-rose-200/80">
              <ShieldCheckIcon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-stone-900">Original, Human Research</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Every article in our journal reflects real seminar case studies, financial realities, and cultural wisdom. We reject automated AI slop and unverified advice.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center border border-amber-200/80">
              <HeartHandshakeIcon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-stone-900">Cultural &amp; Ethical Respect</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              We bridge traditional values (such as joint family dynamics and auspicious ceremonies) with progressive autonomy, financial equality, and mutual respect.
            </p>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-stone-200/90 shadow-2xs space-y-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center border border-emerald-200/80">
              <UsersIcon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-stone-900">100% Free Utilities</h3>
            <p className="text-xs text-stone-600 leading-relaxed">
              Our tools (like the Marriage Biodata Maker and Frame Studio) run strictly in the user&apos;s browser. We do not sell or monetize personal candidate data.
            </p>
          </div>
        </div>
      </section>

      {/* Official Contact & Operating Details */}
      <section className="px-6 md:px-12 max-w-5xl mx-auto mb-20">
        <div className="bg-stone-50 border border-stone-200 rounded-3xl p-6 sm:p-8 space-y-4">
          <span className="text-xs font-bold uppercase tracking-wider text-rose-800 block">
            Administrative &amp; Grievance Office
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs text-stone-700">
            <div>
              <span className="font-bold text-stone-900 block mb-1">Headquarters:</span>
              <p className="flex items-start gap-1.5">
                <MapPinIcon className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>Surat, Gujarat, India - 395009</span>
              </p>
            </div>
            <div>
              <span className="font-bold text-stone-900 block mb-1">Helpline Contacts:</span>
              <p className="flex items-start gap-1.5 font-semibold">
                <PhoneIcon className="w-4 h-4 text-rose-600 flex-shrink-0 mt-0.5" />
                <span>{OFFICIAL_HELPLINE.display}</span>
              </p>
            </div>
            <div>
              <span className="font-bold text-stone-900 block mb-1">Official Email:</span>
              <p className="font-semibold text-rose-700">
                privacy.ekdujekeliye@gmail.com
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-stone-200 bg-white py-8 px-6 text-center text-xs text-stone-500">
        <p className="font-medium text-stone-700">
          Ek Duje Ke Liye &bull; A Special Program for Couples by Mr. Manish Vaghasiya
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] mt-2">
          <Link href="/privacy-policy" className="hover:text-rose-700 hover:underline">Privacy Policy</Link>
          <span>&bull;</span>
          <Link href="/terms" className="hover:text-rose-700 hover:underline">Terms &amp; Conditions</Link>
          <span>&bull;</span>
          <Link href="/blog" className="hover:text-rose-700 hover:underline">Editorial Journal</Link>
          <span>&bull;</span>
          <Link href="/biodata-maker" className="hover:text-rose-700 hover:underline">Biodata Maker</Link>
          <span>&bull;</span>
          <Link href="/contact" className="hover:text-rose-700 hover:underline">Contact Us</Link>
        </div>
      </footer>
    </div>
  );
}
