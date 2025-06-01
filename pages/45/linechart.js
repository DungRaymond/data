import LineChartWithTrend from "../../modules/RatioDotsLineChart.js";
import axios from "axios";

function Page({parsedData}) {

    return( <>
        <LineChartWithTrend parsedData={parsedData.data}/>
    </>)
}

export default Page;

export async function getServerSideProps(context) {
    let parsedData = {
        data: []
    };
    try {
    const response = await axios.get(process.env.basepath + `/api/ratio45`); // get analyzed from result
    let ratioDatas = JSON.parse(response.data);
    parsedData.data = ratioDatas[18].ratios.map(each => {
        return {x: each.term, y: each.ratio}
        
    })
    console.log(parsedData);

    } catch (error) {
        console.error(error);
    }
    return{
        props: {parsedData}
    }
}