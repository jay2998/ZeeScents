import { useMemo, useState } from "react";
import HeroSection from "../components/sections/HeroSection";
import BlogCard from "../components/BlogCard";
import { blogs as BLOGS } from "../data/blogs";

const CATEGORIES = ["All Blogs", "Scent Guide", "Fragrance Tips", "Brand Stories"];
const blogHero = "https://images.unsplash.com/photo-1585386959984-a41552231693?auto=format&fit=crop&w=2200&q=90";

const Blog = () => {
  const [active, setActive] = useState("All Blogs");

  const filtered = useMemo(() => {
    return active === "All Blogs"
      ? BLOGS
      : BLOGS.filter((b) => b.category === active);
  }, [active]);

  const featured = filtered[0];
  const rest = filtered.slice(1);
  const mobileCards = filtered.slice(0, 3);

  return (
    <div className="bg-[#f8f8f8]">
           <HeroSection
  mode="blog"
  image={blogHero}
  badge={{ label: "Journal", text: "Stories & scent" }}
  heading="The ZeeScents Journal"
  subtext="Editorial notes on fragrance, ingredients, and the world behind the label"
  primaryLabel="New Arrivals"
  secondaryLabel="Best Sellers"
/>

      <section className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 md:px-8 md:py-12 lg:px-12 lg:py-16 xl:px-20 2xl:px-28">
        <div className="w-full rounded-full bg-[#eeeeee] p-1.5">
  <div className="flex w-full gap-2 overflow-x-auto sm:overflow-visible">
    {CATEGORIES.map((cat) => (
      <button
        key={cat}
        onClick={() => setActive(cat)}
        className={`min-w-max flex-1 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-all duration-300 sm:px-5 sm:py-2.5 sm:text-base ${
          active === cat
            ? "bg-black text-white shadow-sm"
            : "bg-white text-black hover:bg-black/5"
        }`}
      >
        {cat}
      </button>
    ))}
  </div>
</div>

        {filtered.length > 0 ? (
          <>
            <div className="hidden md:block">
              <div className="flex flex-col gap-4">
                {featured && <BlogCard blog={featured} large />}
                {rest.length > 0 && (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {rest.map((blog) => (
                      <BlogCard key={blog.slug} blog={blog} />
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:hidden">
              {mobileCards.map((blog, i) => (
                <BlogCard key={blog.slug} blog={blog} large={i === 0} />
              ))}
            </div>

            {filtered.length > 3 && (
              <div className="md:hidden">
                <button className="mx-auto mt-2 block rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white">
                  View more
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="flex flex-col items-center justify-center py-20 sm:py-28 md:py-32 gap-3">
            <p className="font-display text-xl font-medium text-black sm:text-2xl">
              No posts found
            </p>
            <p className="text-sm text-black/40">
              Try selecting a different category
            </p>
          </div>
        )}
      </section>
    </div>
  );
};

export default Blog;
