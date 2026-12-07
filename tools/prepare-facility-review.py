"""Build factual review metadata from the official site's contact directory.

No address geocoding: map-camera coordinates stay mapViewHint, never location.
Run research-geography.py first. No models/scene placements are generated.
"""
from pathlib import Path
import hashlib
import json
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PAGES = ROOT / '.test-artifacts/geography-research/pages.json'
CONTACT = 'https://happy-life-group.com/contact/'
SHELTER = 'https://w3fs.tainan.gov.tw/Download.ashx?n=6YG%2F6Zuj5pS25a656JmV5omA5LiA6Ka96KGoLTExNS4wMy4wNS5wZGY%3D&u=LzAwMS9VcGxvYWQvMTc3L3JlbGZpbGUvMTk1MjIvODgwMTE2Ny80NzY3NzQyMy02MDRiLTQ1OTAtOWM5Ny1jOTQ1MDdjMGJmYTAucGRm'

def main():
    pages = json.loads(PAGES.read_text(encoding='utf-8'))
    # facilityId, name, official address, expected district, buildingId,
    # official-page title prefix, legacy building/exploration ID, mission order.
    rows = [
      ('daihe','永春大和日照中心','臺南市北區中華北路一段488號2樓','北區','daihe','永春大和號','daihe',1),
      ('annan','樂活安南日照中心','臺南市安南區海佃路四段17號','安南區','annan','樂活安南日照中心','annan',2),
      ('longshan','樂活七股龍山日照中心','臺南市七股區龍山里211-33號','七股區','longshan','樂活七股龍山日照中心','longshan',3),
      ('yihe','樂活七股義合日照中心','臺南市七股區義合里義合72-2號','七股區','yihe','樂活七股義合日照中心','yihe',4),
      ('xinying','樂活新營日照中心','臺南市新營區武昌街8號5樓','新營區','xinying','樂活新營日照中心','xinying',5),
      ('lohas-island','樂活島日間作業設施','臺南市安平區漁光路89巷39號之2','安平區','yuguang-community-center','安平樂活島','day-work',None),
      ('xinying-residential','樂活新營住宿式長照機構','臺南市新營區武昌街8號2~4樓','新營區','xinying','樂活新營住宿式長照機構',None,None),
      ('yongchun-nursing','永春護理之家','臺南市南區永春街7號','南區','site-yongchun-nursing','永春護理之家',None,None),
      ('wannian','萬年護理之家','臺南市南區萬年路160巷6號','南區','site-wannian','萬年護理之家',None,None),
      ('cixiang','慈祥護理之家','臺南市仁德區中正路二段1225-1號','仁德區','site-cixiang','慈祥護理之家',None,None),
      ('lanting','蘭亭居護理之家','臺南市歸仁區長榮路三段400號','歸仁區','site-lanting','蘭亭居護理之家',None,None),
      ('lohas-house','樂活屋老人長期照顧中心','臺南市南區新興路173號','南區','site-lohas-house','樂活屋老人長期照顧中心',None,None),
      ('dongyuan','東園老人長期照顧中心','臺南市安南區公學路六段360號','安南區','site-dongyuan','東園老人長期照顧中心',None,None),
      ('kangjian','康健老人長期照顧中心','臺南市佳里區佳南路797號','佳里區','site-kangjian','康健老人長期照顧中心',None,None),
      ('kangtai','康泰老人長期照顧中心','臺南市佳里區佳南路799號','佳里區','site-kangtai','康泰老人長期照顧中心',None,None),
      ('yukangmei','裕康美老人長照中心','臺南市安南區北汕尾三路536號','安南區','site-yukangmei','裕康美老人長照中心',None,None),
      ('meiliyuan','美麗園老人長照中心','臺南市安南區北汕尾三路532號','安南區','site-meiliyuan','美麗園老人長照中心',None,None),
      ('clinic','樂活全齡綜合診所','臺南市仁德區中正路二段1225號1-3樓','仁德區','clinic',None,'clinic',None),
      ('yongchun-home-care','永春居家長照機構','臺南市南區永春街9號','南區','site-yongchun-home-care',None,None,None),
      ('yongxia-home-care','永夏居家長照機構','臺南市新營區新北街204號1樓','新營區','site-yongxia-home-care',None,None,None),
      ('yongchun-home-nursing','永春居家護理所','臺南市南區萬年路160巷9號1樓','南區','transport',None,'transport',None),
      ('foundation-south','樂活基金會溪南辦公室','臺南市安南區海佃路四段17號','安南區','site-foundation-south',None,None,None),
      ('headquarters','樂活集團總部',None,None,'headquarters',None,'headquarters',None),
      ('meal-factory','樂活現煮食團膳工廠',None,None,'headquarters',None,None,None),
      ('nursing-placeholder','長照住宿式機構（遊戲佔位）',None,None,'nursing',None,'nursing',None),
      ('home-care-placeholder','居家長照服務（遊戲佔位）',None,None,'home-care',None,'home-care',None),
      ('hospital-fictional','社區綜合醫院（虛構）',None,None,'hospital',None,'hospital',None),
    ]
    facilities, sources = [], {}
    for fid, name, addr, district, bid, prefix, legacy, order in rows:
        page = next((p for p in pages if prefix and p.get('title','').startswith(prefix)), None)
        contact = next(p for p in pages if p['url'] == CONTACT)
        # The Dahe SPA's fetched HTML has no address; its address is verified
        # against the official group's contact directory footer instead.
        evidence = page if page and fid != 'daihe' else contact
        sources[evidence['url']] = {'url':evidence['url'], 'title':evidence['title'], 'checkedAt':'2026-12-07', 'sha256':evidence['sha256'],
            'license':'公開地址事實查核；官網未宣告開放授權，不匯入照片、模型或地圖圖磚'}
        hint = None
        if page:
            for frame in page.get('frames',[]):
                match = re.search(r'!2d(-?\d+\.\d+)!3d(-?\d+\.\d+)',frame)
                if match:
                    hint = {'longitude':float(match[1]), 'latitude':float(match[2]), 'sourceUrl':page['url'], 'iframeUrl':frame,
                        'kind':'viewport-only-not-a-facility-coordinate', 'license':'官網嵌入Google Maps之視窗參數；未取得開放地理資料授權，不作建築定位'}
        facilities.append({'facilityId':fid, 'name':name, 'buildingId':bid, 'legacyId':legacy, 'missionOrder':order,
            'address':addr, 'expectedDistrict':district, 'addressStatus':'official-verified' if addr else 'pending',
            'coordinate':None, 'coordinateStatus':'pending', 'humanApproved':False, 'mapViewHint':hint,
            'sourceUrl':evidence['url'] if addr else None, 'checkedAt':'2026-12-07',
            'note':'官網地址已核對；精確經緯度與入口待人工確認。' if addr else '未證實與真實機構對應，不自動套用相似名稱地址。'})
    island = next(f for f in facilities if f['facilityId']=='lohas-island')
    island['coordinate'] = {'longitude':120.15996, 'latitude':22.97692, 'crs':'EPSG:4326', 'sourceUrl':SHELTER+'#page=12',
        'kind':'government-building-reference', 'license':'公開政府文件中之地點事實；PDF未獨立標示開放授權，不複製文件或圖像', 'precision':'原資料5位小數且未明示CRS；以WGS84近似預覽，非入口/測量成果'}
    island['note'] = '115.03.05政府避難處所名冊第12頁SD708-0006與官網門牌相符；歷年點位不同，候選點仍pending，須人工核對建築及入口。'
    next(f for f in facilities if f['facilityId']=='xinying-residential')['note'] = '依使用者指示及官網同一武昌街8號，與新營日照共用既有xinying模型；未將中央nursing佔位直接認定為此機構。'
    next(f for f in facilities if f['facilityId']=='foundation-south')['note'] = '官網同為海佃路四段17號；同棟實體關係pending，未擅自合併。'
    folder = ROOT/'src/world/data'
    folder.mkdir(parents=True, exist_ok=True)
    (folder/'facility-review.json').write_text(json.dumps(facilities, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    (folder/'facility-sources.json').write_text(json.dumps({'checkedAt':'2026-12-07','sources':list(sources.values()),
        'exclusions':[{'name':'樂活太陽花','operatingStatus':'closed','source':'user instruction 2026-12-07','note':'官網導覽仍有連結；不納入現行據點，也不生成模型。'}]},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    if (folder/'facility-coordinate-source.json').exists():
        subprocess.run(['node', 'tools/apply-facility-coordinates.mjs'], cwd=ROOT, check=True)
    else:
        print(f'{len(facilities)} review rows, all pending human approval; no scene edits.')

if __name__ == '__main__':
    main()
