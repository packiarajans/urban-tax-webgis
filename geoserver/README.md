# GeoServer setup

## 1. Install & first login
1. Download the **Platform Independent Binary**, unzip.
2. **Change the port from 8080 to 8595** (8080/8090 are in use): open
   `geoserver/start.ini` and set `jetty.http.port=8595` (or start with
   `bin\startup.bat` after `set JETTY_PORT=8595`). Then run `bin\startup.bat`.
3. Open http://localhost:8595/geoserver — default login is `admin` / `geoserver`.
4. **Change the admin password immediately** (Security → Users, Groups, Roles).
5. Optionally disable the sample workspaces/layers you don't need.

## 2. Connect PostGIS
1. **Workspaces** → *Add new* → name `urbantax`, namespace URI e.g. `http://localhost/urbantax`.
2. **Stores** → *Add new store* → **PostGIS**:
   - host `localhost`, port `5432`, database `urban_tax`, user/password as in your DB.
3. **Layers** → *Add new* → publish `properties`, `wards`, `zones`.
   - Set the SRS to `EPSG:4326`, compute the native + lat/lon bounding boxes.

## 3. Styles (SLD)
1. **Styles** → *Add a new style* → upload `styles/tax_status.sld`, name it `tax_status`.
2. Repeat for `styles/zones.sld` (`zones`).
3. On each layer's **Publishing** tab, set its default style.

## 4. Security hardening
- Never expose port 8595 directly to the internet — put it behind Nginx.
- Create a read-only GeoServer role for the app; enable **WFS-T** only for roles that edit.
- Turn off the sample data and the Web Admin from public networks.
- Restrict service access under **Security → Data / Services**.

## 5. Test
- WMS:  `.../urbantax/wms?service=WMS&version=1.1.1&request=GetCapabilities`
- WFS:  `.../urbantax/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=urbantax:properties&outputFormat=application/json`
