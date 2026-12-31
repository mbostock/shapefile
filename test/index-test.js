var fs = require("fs"),
    os = require("os"),
    path = require("path"),
    tape = require("tape"),
    shapefile = require("../");

testConversion("empty");
testConversion("boolean-property");
testConversion("number-property");
testConversion("number-null-property");
testConversion("string-property");
testConversion("mixed-properties");
testConversion("date-property");
testConversion("utf8-property", {encoding: "utf8"});
testConversion("latin1-property");
testConversion("points");
testConversion("multipoints");
testConversion("polylines");
testConversion("polygons");
testConversion("null");
testConversion("ignore-properties", {ignoreProperties: true});

tape("shapefile.read(uppercase .SHP/.DBF)", function(test) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), "shapefile-upper-"));
  var shpPath = path.join(dir, "POINTS.SHP");
  var dbfPath = path.join(dir, "POINTS.DBF");
  fs.copyFileSync("test/points.shp", shpPath);
  fs.copyFileSync("test/points.dbf", dbfPath);
  function cleanup() {
    fs.unlinkSync(shpPath);
    fs.unlinkSync(dbfPath);
    fs.rmdirSync(dir);
  }
  Promise.all([
    shapefile.read(shpPath),
    shapefile.openShp(shpPath).then(function(source) { return source.cancel(); }),
    shapefile.openDbf(dbfPath).then(function(source) { return source.cancel(); })
  ]).then(function(results) {
    var actual = results[0];
    var expected = JSON.parse(fs.readFileSync("test/points.json", "utf8"));
    actual.features.forEach(fixActualProperties);
    expected.features.forEach(fixExpectedProperties);
    test.deepEqual(actual, expected);
    cleanup();
    test.end();
  }).catch(function(error) {
    cleanup();
    test.end(error);
  });
});

function testConversion(name, options) {
  tape("shapefile.read(" + name + ")", function(test) {
    shapefile.read("test/" + name + ".shp", undefined, options)
      .then(actual => {
        var expected = JSON.parse(fs.readFileSync("test/" + name + ".json", "utf8"));
        actual.features.forEach(fixActualProperties);
        expected.features.forEach(fixExpectedProperties);
        test.deepEqual(actual, expected);
        test.end();
      })
      .catch(error => test.end(error));
  });
}

function fixActualProperties(feature) {
  for (var key in feature.properties) {
    if (feature.properties[key] == null) {
      delete feature.properties[key];
    }
  }
  delete feature.properties.FID; // ogr2ogr built-in?
}

function fixExpectedProperties(feature) {
  var d = feature.properties.date;
  if (d) feature.properties.date = new Date(+d.substring(0, 4), d.substring(4, 6) - 1, +d.substring(6, 8));
}
