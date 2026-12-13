statsTotalsApp = angular.module('statsTotalsApp', []);
statsTotalsApp.config( function($interpolateProvider) {
  $interpolateProvider.startSymbol('[[');
  $interpolateProvider.endSymbol(']]');
});

statsTotalsApp.controller('statsTotalsAppCtrl', function ($scope) {
  //
  // Set defaults and initialize:
  $scope.chartTotals = false;  // checkbox
  $scope.chartEvents = undefined;
  $scope.chartMargins = {};
  //
  // Define function to toggle checkbox:
  $scope.toggleChartTotals = function() {
    //console.log($scope.chartTotals);
    if ( $scope.options ) {
      updateChart($scope.options);
    }
  };
  //
  // Update the totals charts:
  var updateChart = function (data) {
    if ( data ) {
      if ( $scope.chartTotals ) {
        data.chart.events = $scope.chartEvents;
        data.chart.marginBottom = $scope.chartMargins.marginBottom;
        data.chart.marginRight = $scope.chartMargins.marginRight;
      } else {
        data.chart.events = {};
        //data.exporting.chartOptions.marginBottom = 80;  // does not work
        data.chart.marginBottom = null;
        data.chart.marginRight = null;
      }
      var chart = new Highcharts.Chart(data);
      //console.log('chart updated');
    }
  };
  //
  // Initialize the totals-vs-time Highcharts options:
  var options = $scope.options = {
    global: { useUTC: true },
    chart: {
      type: 'area',
      renderTo: 'nea_vs_time_chart',
      zoomType: 'x'
    },
    title: { text: 'Near-Earth Asteroids Discovered' },
    subtitle: { text: undefined, useHTML: true },
    xAxis: {
      min: Date.UTC(1980, 0, 1),
      //min: Date.UTC(1990, 0, 1), // for custom PDCO chart
      minRange: 30*86400*1000,
      type: "datetime",
      title: { text: 'Discovery Date' },
      dateTimeLabelFormats: {
        second: '%Y-%m-%d %H:%M',
        minute: '%Y-%m-%d %H:%M',
        hour: '%Y-%m-%d',
        day: '%Y-%m-%d',
        week: '%Y-%m-%d',
        month: '%Y-%m',
        year: '%Y'
      }
    },
    yAxis: [
      {
        min: 0,
        title: { text: 'Cumulative Number Discovered' },
        labels: { format: '{value:,.0f}' }
      },
      { 
        linkedTo: 0,
        opposite: true,
        title: null,
        labels: { format: '{value:,.0f}' }
      }
    ],
    legend: {
      align: 'left',
      x: 90,
      verticalAlign: 'top',
      y: 60,
      width: 90,
      floating: true,
      symbolRadius: 0,  // force symbols to be square instead of round
      backgroundColor: (Highcharts.theme && Highcharts.theme.background2) || 'white',
      borderColor: '#999',
      borderWidth: 1,
      shadow: true
    },
    tooltip: { },
    plotOptions: {
      area: {
        lineWidth: 0,
        fillOpacity: 1.0,
        marker: { enabled: false }
      },
      series: {
        animation: {
          enabled: true,
          duration: 500
        },
        dataGrouping: {
          approximation: 'average'
        }
      }
    },
    series: null,
    exporting: {
      filename: "nea_vs_time_chart",
      chartOptions: {
        labels: {
          style: { 'font-size': '10px', color: '#666' },
          items: [
            {
              html: "https://cneos.jpl.nasa.gov/stats/",
              style: { left: '-60px', top: '315px' }
            },
            {
              html: "Alan Chamberlin (JPL/Caltech)",
              style: { left: '350px', top: '315px' }
            }
          ]
        }
      }
    },
    credits: { enabled: false }
  };


  // Wait until the "load" event fires so all resources are available:
  $(function () {


    // Load the NEA-vs-time JSON data file:
    $.getJSON('nea_vs_time.json', function(jdata) {
      //console.log(jdata[0].latestDate);
      //
      options.subtitle.text = 'Most recent discovery: <em>' + jdata[0].latestDate + '</em>';
      options.series = jdata[1];
      //
      // Define the events.load function to render the totals table:
      $.get('numbers.dat', function(dat) {
        var rec = dat.split("\n");
        //console.log(rec[3]);
        //
        // field[0] = date
        // field[1] = NEC
        // field[2] = Atira
        // field[3] = Aten
        // field[4] = Apollo
        // field[5] = Amor
        // field[6] = PHA-KM
        // field[7] = PHA
        // field[8] = NEA-KM
        // field[9] = NEA140
        // field[10] = NEA
        // field[11] = NEO
        var field = rec[3].split(/\s+/);
        //var w = 22/3;  // monospace character width (approx.)
        var w = 600/82.5;  // monospace character width (approx.)
        var lineSpace = 15;  // vertical line spacing (px.)
        var label_css = {color:"black","font-family":"courier,monospace"};
        var wMax = field[10].length;
        var t_left = {'text-anchor': 'start'};
        $scope.chartMargins = { marginRight: 165 };
        $scope.chartEvents = {
          load: function(){
            var xL = 535;
            var xR = xL + 3 + w;
            var y = 122;
            var bbox = { x: xL-5*w-1, y: y+2, width: 12*w+4, height: 10*lineSpace+4 };
            this.renderer.rect(bbox).attr({stroke:'black','stroke-width':0.5,fill:'#fff'}).add();
            this.renderer.label('<b>NEAs:</b>',xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            y += lineSpace;
            this.renderer.label(field[10],xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label('all',xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
            y += lineSpace;
            this.renderer.label(field[9],xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label('>140m',xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
            y += lineSpace;
            this.renderer.label(field[8],xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label('>1km',xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
            y += lineSpace;
            y += lineSpace;
            this.renderer.label('<b>PHAs:</b>',xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            y += lineSpace;
            this.renderer.label(field[7],xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label('all',xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
            y += lineSpace;
            this.renderer.label(field[6],xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label('>1km',xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
            y += lineSpace;
            y += lineSpace;
            this.renderer.label('<b>NECs:</b>',xL,y).css(label_css).attr({'text-anchor': 'end'}).add();
            this.renderer.label(field[1],xR,y).css(label_css).attr({'text-anchor': 'start'}).add();
          }
        };
      });
      updateChart(options);
    })
    .fail( function(jqXHR, textStatus, errorThrown) {
      console.log('getJSON request failed! ' + textStatus);
      var html = '<div id="getJSON" data-alert class="alert-box alert">'
        + 'Data temporarily unavailable. Please try again shortly.' + '</div>';
      $(html).appendTo('#nea_vs_time_chart');
    });


    // Load the "numbers" JSON data file and build the corresponding DataTable:
    $.getJSON('numbers.json', function(jdata) {
      //
      // Build table headings:
      var buttonTitle = 'CNEOS NEO Discovery Totals vs. Time';
      // add most recent discovery date?
      var columns = [
      ];
      $(jdata.fields).each(function(index, value) { columns.push({title: value}); });
      var data = [];
      //
      // Create the DataTable:
      $(document).ready(function(){
        //
        // Setup dataTable buttons and controls:
        var dtDOM = '<"top"lri>t<"bottom"Bp><"clear">';
        var buttons = Utils.buttons.slice();
        buttons[0].title = buttonTitle;
        buttons[0].message = 'https://cneos.jpl.nasa.gov/stats/';
        //
        // Generate DataTable:
        $('#totals_vs_time_table').DataTable({
          "dom": dtDOM,
          "buttons": buttons,
          "conditionalPaging": true,
          "language": {
            "paginate": {
              "previous": "Previous",
              "next": "Next"
            }
          },
          "data": jdata.data,
          "columns": columns,
          "columnDefs": [
            {
              "targets": [ 0 ],
              "className": "dt-center",
              "orderable": true
            },
            {
              "targets": [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11 ],
              "className": "dt-center",
              "orderable": false
            }
          ],
          "order": [[0, 'desc']]
        });
      });

    });

  });

});  // Controller
