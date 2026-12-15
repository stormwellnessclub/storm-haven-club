import nextChapter from "@/assets/events/blueprint-next-chapter.jpeg.asset.json";
import chapterInspiration from "@/assets/events/blueprint-chapter-inspiration.jpeg.asset.json";
import creativeTable from "@/assets/events/blueprint-creative-table.jpeg.asset.json";
import materialsTable from "@/assets/events/blueprint-materials-table.jpeg.asset.json";
import spark from "@/assets/events/blueprint-spark.jpg.asset.json";
import selfLove from "@/assets/events/blueprint-self-love.jpg.asset.json";
import beautifulLife from "@/assets/events/blueprint-beautiful-life.jpg.asset.json";
import howGood from "@/assets/events/blueprint-how-good.jpg.asset.json";
import goodFortune from "@/assets/events/blueprint-good-fortune.jpg.asset.json";
import repeats from "@/assets/events/blueprint-repeats.jpg.asset.json";
import visionBoard from "@/assets/events/blueprint-vision-board.jpg.asset.json";

/** Owner-supplied inspiration, not photographs of a Storm event. */
export const blueprintImagery = {
  nextChapter, chapterInspiration, creativeTable, materialsTable, visionBoard,
};
/** The four-chapter story shared by the page, flyers and reels. Alt text repeats the lettering already on each image. */
export const blueprintChapters = [
  { label: "Chapter one", images: [
    { url: spark.url, alt: "her spark is back. Sunlight sparkling on water." },
    { url: selfLove.url, alt: "you have entered the era of upgraded self love. Handwritten in lipstick." },
  ] },
  { label: "Chapter two", images: [
    { url: beautifulLife.url, alt: "I was born for a ridiculously beautiful life. A woman laughing in a lounge with a coupe glass." },
    { url: howGood.url, alt: "Universe, show me how good it gets. A glittering coupe glass." },
    { url: goodFortune.url, alt: "Good fortune is always finding me. A gold sequin dress." },
  ] },
  { label: "Chapter three", images: [
    { url: repeats.url, alt: "your brain believes what it repeats. Two hands holding sparkling clutches." },
    { url: materialsTable.url, alt: "Vision-board inspiration: scissors, paper, magazine cutouts and candlelight on a creative table." },
  ] },
  { label: "Chapter four", images: [
    { url: chapterInspiration.url, alt: "You've entered the chapter where it all goes right." },
  ] },
];
