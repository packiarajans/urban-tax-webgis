<?xml version="1.0" encoding="UTF-8"?>
<StyledLayerDescriptor version="1.0.0"
    xmlns="http://www.opengis.net/sld"
    xmlns:ogc="http://www.opengis.net/ogc"
    xmlns:xlink="http://www.w3.org/1999/xlink"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="http://www.opengis.net/sld
      http://schemas.opengis.net/sld/1.0.0/StyledLayerDescriptor.xsd">
  <NamedLayer>
    <Name>tax_status</Name>
    <UserStyle>
      <Title>Parcels by tax status</Title>
      <FeatureTypeStyle>
        <!-- Colour parcels by usage_type as a simple starting style.
             Swap the PropertyName to a joined tax status column when available. -->
        <Rule>
          <Title>Residential</Title>
          <ogc:Filter><ogc:PropertyIsEqualTo>
            <ogc:PropertyName>usage_type</ogc:PropertyName><ogc:Literal>residential</ogc:Literal>
          </ogc:PropertyIsEqualTo></ogc:Filter>
          <PolygonSymbolizer>
            <Fill><CssParameter name="fill">#7fc97f</CssParameter></Fill>
            <Stroke><CssParameter name="stroke">#333333</CssParameter><CssParameter name="stroke-width">0.5</CssParameter></Stroke>
          </PolygonSymbolizer>
        </Rule>
        <Rule>
          <Title>Commercial</Title>
          <ogc:Filter><ogc:PropertyIsEqualTo>
            <ogc:PropertyName>usage_type</ogc:PropertyName><ogc:Literal>commercial</ogc:Literal>
          </ogc:PropertyIsEqualTo></ogc:Filter>
          <PolygonSymbolizer>
            <Fill><CssParameter name="fill">#fdc086</CssParameter></Fill>
            <Stroke><CssParameter name="stroke">#333333</CssParameter><CssParameter name="stroke-width">0.5</CssParameter></Stroke>
          </PolygonSymbolizer>
        </Rule>
        <Rule>
          <Title>Other</Title>
          <PolygonSymbolizer>
            <Fill><CssParameter name="fill">#beaed4</CssParameter></Fill>
            <Stroke><CssParameter name="stroke">#333333</CssParameter><CssParameter name="stroke-width">0.5</CssParameter></Stroke>
          </PolygonSymbolizer>
        </Rule>
      </FeatureTypeStyle>
    </UserStyle>
  </NamedLayer>
</StyledLayerDescriptor>
