import { Button, Grid } from "@mui/material";
import LineChartWithTrend from "../../modules/RatioDotsLineChart.js";
import axios from "axios";
import { useState } from "react";

function Page({parsedData}) {
  const [numberInput1, setNumberInput1] = useState(23)
  const [lineData1, setLineData1] = useState(parsedData.parsed[numberInput1])
  const [numberInput2, setNumberInput2] = useState(18)
  const [lineData2, setLineData2] = useState(parsedData.parsed[numberInput2])
  const [numberInput3, setNumberInput3] = useState(43)
  const [lineData3, setLineData3] = useState(parsedData.parsed[numberInput3])
  const [numberInput4, setNumberInput4] = useState(3)
  const [lineData4, setLineData4] = useState(parsedData.parsed[numberInput4])
  const [numberInput5, setNumberInput5] = useState(28)
  const [lineData5, setLineData5] = useState(parsedData.parsed[numberInput5])
  const [numberInput6, setNumberInput6] = useState(30)
  const [lineData6, setLineData6] = useState(parsedData.parsed[numberInput6])
  const [numberInput7, setNumberInput7] = useState(30)
  const [lineData7, setLineData7] = useState(parsedData.parsed[numberInput7])
  const [numberInput8, setNumberInput8] = useState(30)
  const [lineData8, setLineData8] = useState(parsedData.parsed[numberInput8])
  const [numberInput9, setNumberInput9] = useState(30)
  const [lineData9, setLineData9] = useState(parsedData.parsed[numberInput9])
  const [numberInput10, setNumberInput10] = useState(30)
  const [lineData10, setLineData10] = useState(parsedData.parsed[numberInput10])
  const [numberInput11, setNumberInput11] = useState(30)
  const [lineData11, setLineData11] = useState(parsedData.parsed[numberInput11])
  const [numberInput12, setNumberInput12] = useState(30)
  const [lineData12, setLineData12] = useState(parsedData.parsed[numberInput12])

  const setTrendingLineNumber1 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput1').value;
      if(par < 36 && par > 0) {
        setNumberInput1(par - 1)
        setLineData1(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber2 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput2').value;
      if(par < 36 && par > 0) {
        setNumberInput2(par - 1)
        setLineData2(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber3 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput3').value;
      if(par < 36 && par > 0) {
        setNumberInput3(par - 1)
        setLineData3(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber4 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput4').value;
      if(par < 36 && par > 0) {
        setNumberInput4(par - 1)
        setLineData4(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber5 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput5').value;
      if(par < 36 && par > 0) {
        setNumberInput5(par - 1)
        setLineData5(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber6 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput6').value;
      if(par < 36 && par > 0) {
        setNumberInput6(par - 1)
        setLineData6(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber7 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput7').value;
      if(par < 36 && par > 0) {
        setNumberInput7(par - 1)
        setLineData7(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber8 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput8').value;
      if(par < 36 && par > 0) {
        setNumberInput8(par - 1)
        setLineData8(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber9 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput9').value;
      if(par < 36 && par > 0) {
        setNumberInput9(par - 1)
        setLineData9(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber10 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput10').value;
      if(par < 36 && par > 0) {
        setNumberInput10(par - 1)
        setLineData10(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber11 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput11').value;
      if(par < 36 && par > 0) {
        setNumberInput11(par - 1)
        setLineData11(parsedData.parsed[par - 1])
      }

    }
  }
  const setTrendingLineNumber12 = (event) => {
    if(event.key === 'Enter') {
      const par = document.getElementById('numberInput12').value;
      if(par < 36 && par > 0) {
        setNumberInput12(par - 1)
        setLineData12(parsedData.parsed[par - 1])
      }

    }
  }
    return( 
    <>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput1'} onKeyDown={event => {
                setTrendingLineNumber1(event)
              }} />
            <h1>Showing 1: {numberInput1 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData1}/>

        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput2'} onKeyDown={event => {
                setTrendingLineNumber2(event)
              }} />
            <h1>Showing 2: {numberInput2 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData2}/>

        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput3'} onKeyDown={event => {
                setTrendingLineNumber3(event)
              }} />
            <h1>Showing 3: {numberInput3 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData3}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput4'} onKeyDown={event => {
                setTrendingLineNumber4(event)
              }} />
            <h1>Showing 4: {numberInput4 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData4}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput5'} onKeyDown={event => {
                setTrendingLineNumber5(event)
              }} />
            <h1>Showing 5: {numberInput5 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData5}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput6'} onKeyDown={event => {
                setTrendingLineNumber6(event)
              }} />
            <h1>Showing 6: {numberInput6 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData6}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput7'} onKeyDown={event => {
                setTrendingLineNumber7(event)
              }} />
            <h1>Showing 7: {numberInput7 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData7}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput8'} onKeyDown={event => {
                setTrendingLineNumber8(event)
              }} />
            <h1>Showing 8: {numberInput8 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData8}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput9'} onKeyDown={event => {
                setTrendingLineNumber9(event)
              }} />
            <h1>Showing 9: {numberInput9 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData9}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput10'} onKeyDown={event => {
                setTrendingLineNumber10(event)
              }} />
            <h1>Showing 10: {numberInput10 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData10}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput11'} onKeyDown={event => {
                setTrendingLineNumber11(event)
              }} />
            <h1>Showing 11: {numberInput11 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData11}/>
        <Grid container xs={12}>
          
            <input className='textInput' type='text' id={'numberInput12'} onKeyDown={event => {
                setTrendingLineNumber12(event)
              }} />
            <h1>Showing 12: {numberInput12 + 1}</h1>
          
        </Grid>
        <LineChartWithTrend parsedData={lineData12}/>

    </>)
}

export default Page;

export async function getServerSideProps(context) {
    let parsedData = {
        unparsed: [],
        parsed: []
    };
    try {
    const response = await fetch(process.env.basepath + "api/getratio", {
                        method: "POST", // Use POST method
                        headers: {
                          "Content-Type": "application/json" // Specify content type
                        },
                        body: JSON.stringify({ message: "lebron" }) // Send the message "lebron" in the request body
                      })
                        .then((res) => {
                          if (!res.ok) {
                            throw new Error("Network response was not ok");
                          }
                          return res.json(); // Parse the response JSON
                        })
                        .then((data) => {
                          return data
                        })
                        .catch((error) => {
                          console.error("Fetch error:", error); // Handle any fetch errors
                        }); // get analyzed from result
    for( let [index, each] of response.entries()) {
      let arr = each.ratios.map(ea => {
        return {x: ea.term, y: ea.ratio}
      })
      parsedData.parsed.push(arr);
    }
    // parsedData.parsed = ratioDatas[43].ratios.map(each => {
    //     return {x: each.term, y: each.ratio}
        
    // })
    console.log(parsedData.parsed);
    
    parsedData.unparsed = ratioDatas

    } catch (error) {
        console.error(error);
    }
    return{
        props: {parsedData}
    }
}