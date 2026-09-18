import { useState } from "react";
import { MessageCircleDashed } from "lucide-react";
import { LiaStarSolid } from "react-icons/lia";
import review01 from "../../assets/review_01.avif";
import review11 from "../../assets/review_02.avif";
import review21 from "../../assets/review_03.avif";
import review31 from "../../assets/review_04.avif";
import review41 from "../../assets/review_05.avif";
import review02 from "../../assets/review-01.svg";
import review12 from "../../assets/review-02.svg";
import review22 from "../../assets/review-03.svg";
import review32 from "../../assets/review-04.svg";
import review42 from "../../assets/review-05.svg";

const REVIEWS = [
  { avatar: review01, logo: review02, name: "Hania Farooq", role: "Fragrance Enthusiast", text: "Noir Oud has become my signature scent. The projection is incredible and the smoky oud settles into something warm and refined by evening. Compliments every single time I wear it.", bold: ["The projection is incredible", "Compliments every single time"], rating: 4.9, reviewCount: 1 },
  { avatar: review11, logo: review12, name: "Zara Malik", role: "Beauty Blogger", text: "Citrus Bloom is exactly what I look for in a daytime perfume. Fresh, clean and it lasts well past lunch without turning sharp. My go-to for the office now.", bold: ["Fresh, clean and it lasts well past lunch"], rating: 4.8, reviewCount: 5 },
  { avatar: review21, logo: review22, name: "Bilal Ahmed", role: "Perfume Collector", text: "Velvet Rose Extrait is easily one of the most well-balanced rose fragrances I own. The saffron and vanilla dry-down is luxurious without being heavy. Bottle design is beautiful too.", bold: ["one of the most well-balanced rose fragrances", "Bottle design is beautiful too"], rating: 4.9, reviewCount: 10 },
  { avatar: review31, logo: review32, name: "Areeba Khan", role: "Content Creator", text: "Amber Santal is my cold-weather staple. The sandalwood and cardamom combination feels cozy and expensive at the same time. Longevity is genuinely 8+ hours on my skin.", bold: ["feels cozy and expensive at the same time", "Longevity is genuinely 8+ hours"], rating: 4.9, reviewCount: 8 },
  { avatar: review41, logo: review42, name: "Usman Tariq", role: "Regular Customer", text: "Ordered White Musk after seeing it recommended for everyday wear and it did not disappoint. Light, skin-close, and the pear top note is a lovely surprise. Fast delivery as well.", bold: ["Light, skin-close", "Fast delivery as well"], rating: 4.8, reviewCount: 25 },
];

const highlightText = (text, boldPhrases = []) => {
  let result = text;
  boldPhrases.forEach((phrase) => {
    if (phrase) result = result.replace(phrase, `<strong>${phrase}</strong>`);
  });
  return result;
};

const ReviewSection = () => {
  const [active, setActive] = useState(0);
  const review = REVIEWS[Math.min(active, REVIEWS.length - 1)];

  return (
    <section className="page-section bg-[#f8f8f8]">
      <div className="page-inner flex flex-col gap-6 sm:gap-8 lg:gap-10">
        <div className="flex flex-col items-start gap-3 text-left sm:gap-4">
          <span className="inline-flex items-center gap-2 overflow-hidden rounded-full border border-black/10 bg-white text-xs font-medium text-black shadow-sm">
            <span className="rounded-full bg-black p-2 text-white">
              <MessageCircleDashed size={13} />
            </span>
            <span className="pr-3">Customer Reviews</span>
          </span>

          <h2 className="font-display text-[clamp(2rem,4vw,3.75rem)] font-medium leading-[1.08] tracking-tight text-black">
            The voice of quality
          </h2>

          <p className="max-w-2xl text-sm leading-relaxed text-black/50 sm:text-base">
            Experience the difference through the words of customers who value
            long-lasting, finely composed fragrances.
          </p>
        </div>

        <div className="bg-white rounded-3xl overflow-hidden flex flex-col">
          <div className="px-4 sm:px-6 pt-5 sm:pt-6">
            <div className="inline-flex items-center gap-2 sm:gap-3 bg-[#f8f8f8] rounded-xl px-3 py-2">
              <div className="flex items-center gap-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <LiaStarSolid
                    key={i}
                    size={16}
                    className={i < Math.round(review.rating) ? "text-[#c9a96e]" : "text-black/10"}
                  />
                ))}
              </div>
              <span className="text-xs sm:text-sm font-medium text-black/70">
                {review.rating}/5 from {review.reviewCount}k+ reviews
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center text-center gap-6 sm:gap-8 px-4 sm:px-8 md:px-12 lg:px-16 py-8 sm:py-10 md:py-12">
            {review.logo && <img src={review.logo} alt="brand logo" className="h-5 sm:h-6 object-contain" />}

            <p
              className="text-sm sm:text-base md:text-lg leading-relaxed text-black/80 max-w-3xl transition-all duration-300"
              dangerouslySetInnerHTML={{ __html: highlightText(review.text, review.bold) }}
            />

            <div className="flex items-center gap-3 py-2">
              <div className="h-10 w-10 sm:h-11 sm:w-11 rounded-full overflow-hidden flex-shrink-0">
                <img src={review.avatar} alt={review.name} className="w-full h-full object-cover" />
              </div>
              <div className="text-left">
                <p className="text-sm font-semibold text-black">{review.name}</p>
                <p className="text-xs text-black/40">{review.role}</p>
              </div>
            </div>
          </div>

          <div className="flex overflow-x-auto md:overflow-visible rounded-b-3xl scrollbar-hide">
            {REVIEWS.map((r, i) => (
              <button
                key={i}
                onClick={() => setActive(i)}
                className={`min-w-[120px] sm:min-w-0 flex-1 flex items-center justify-center px-4 py-5 sm:py-8 md:py-10 transition-all duration-300 border-r last:border-r-0 border-black/5 ${
                  i === active ? "bg-black" : "bg-[#eeeeee] hover:bg-black/5"
                }`}
              >
                {r.logo ? (
                  <img
                    src={r.logo}
                    alt={r.name}
                    className={`h-4 sm:h-5 object-contain transition-all duration-300 ${i === active ? "invert" : ""}`}
                  />
                ) : (
                  <span className={`text-xs font-medium ${i === active ? "text-white" : "text-black/60"}`}>{r.name}</span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ReviewSection;
