import SiteHeader from "../components/site-header";
import SiteFooter from "../components/site-footer";
import StoryFeed from "../components/story-feed";

export default function NewsPage() {
  return <main className="public-page"><SiteHeader /><StoryFeed heading="Latest News" description="The latest reporting and perspectives from Kenya, Africa and around the world." /><SiteFooter /></main>;
}
