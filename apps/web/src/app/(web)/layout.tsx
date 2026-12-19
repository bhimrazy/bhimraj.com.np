import FeedbackWidget from "@/components/feedback-widget";
import Footer from "@/components/footer";
import Header from "@/components/header/header";
import { SkipLink } from "@/components/skip-link";
import { Toaster } from "@/components/ui/sonner";

type Props = {
  children: React.ReactNode;
};

export default function Layout({ children }: Props) {
  return (
    <>
      <SkipLink />
      <Header />
      {/* tabIndex: lets the skip link focus this */}
      <div id="main" tabIndex={-1} className="min-h-dvh outline-none">
        {children}
      </div>
      <Footer />
      <FeedbackWidget />
      <Toaster />
    </>
  );
}
