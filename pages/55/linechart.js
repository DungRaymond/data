import LineChartWithTrend from "../../modules/RatioDotsLineChart.js";
import axios from "axios";

function Page(parsedData) {

    return( <>
        <LineChartWithTrend />
    </>)
}

export default Page;

export async function getServerSideProps(context) {
    try {
    const response = await axios.get(process.env.basepath + `/api/ratio55`); // get analyzed from result
    let ratioDatas = JSON.parse(response.data);
    let parsedData = ratioDatas[1].ratios.map(each => {
        return {x: each.term, y: each.ratio}
    })

    return{
        props: {parsedData}
    }
  } catch (error) {
    console.error(error);
  }
}