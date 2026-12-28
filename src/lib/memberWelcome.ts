import logo from "@/assets/storm-logo-dark-trim.png.asset.json";
import lobby from "@/assets/welcome/lobby.asset.json";
import gym from "@/assets/welcome/gym.asset.json";
import spa from "@/assets/welcome/spa.asset.json";
import recovery from "@/assets/welcome/recovery.asset.json";
import cafe from "@/assets/welcome/cafe.asset.json";
import classes from "@/assets/movement/reformer-class.jpg.asset.json";
import type { WelcomeImages } from "../../supabase/functions/_shared/memberWelcome";
export * from "../../supabase/functions/_shared/memberWelcome";
const emailUrl = (url: string) => new URL(url, "https://stormwellnessclub.com").href;
export const welcomeImages: WelcomeImages = {
  logo: emailUrl(logo.url), lobby: emailUrl(lobby.url), classes: emailUrl(classes.url),
  training: emailUrl(gym.url), gym: emailUrl(gym.url), recovery: emailUrl(recovery.url),
  spa: emailUrl(spa.url), cafe: emailUrl(cafe.url),
};