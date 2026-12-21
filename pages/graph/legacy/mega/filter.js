import { TripletCheckerPage } from "../../../../modules/TripletCheckerPage";

const config = {
  title: "Mega Triplet Checker",
  homePath: "/graph/legacy",
  homeLabel: "← Legacy",
  sampleData: [
    { term: "00007", jackpot: ["07", "10", "25", "27", "29", "40"] },
    { term: "00050", jackpot: ["10", "17", "22", "23", "30", "36"] },
    { term: "00107", jackpot: ["06", "12", "23", "25", "29", "43"] },
    { term: "00428", jackpot: ["07", "11", "21", "25", "30", "44"] },
    { term: "01432", jackpot: ["03", "10", "15", "27", "41", "42"] },
  ],
};

export default function Page() {
  return <TripletCheckerPage config={config} />;
}
