/** 中国省级行政区在 china.svg 画布坐标系（1000×820）中的中心点元数据 */
export interface ChinaProvinceMeta {
  adcode: number;
  name: string;   // 与 china.svg 中 data-name 一致
  cx: number;     // 中心点 X（画布 px）
  cy: number;     // 中心点 Y（画布 px）
}
export const CHINA_PROVINCES: ChinaProvinceMeta[] = [
  { adcode: 110000, name: '北京市', cx: 663.3, cy: 269.6 },
  { adcode: 120000, name: '天津市', cx: 675.8, cy: 285.4 },
  { adcode: 130000, name: '河北省', cx: 637.5, cy: 306.8 },
  { adcode: 140000, name: '山西省', cx: 607.9, cy: 314.1 },
  { adcode: 150000, name: '内蒙古自治区', cx: 631.7, cy: 194.1 },
  { adcode: 210000, name: '辽宁省', cx: 746.6, cy: 249.8 },
  { adcode: 220000, name: '吉林省', cx: 794.7, cy: 205.9 },
  { adcode: 230000, name: '黑龙江省', cx: 815.2, cy: 121.9 },
  { adcode: 310000, name: '上海市', cx: 730.9, cy: 421.0 },
  { adcode: 320000, name: '江苏省', cx: 704.6, cy: 390.6 },
  { adcode: 330000, name: '浙江省', cx: 713.0, cy: 450.5 },
  { adcode: 340000, name: '安徽省', cx: 674.2, cy: 408.7 },
  { adcode: 350000, name: '福建省', cx: 684.7, cy: 497.8 },
  { adcode: 360000, name: '江西省', cx: 654.0, cy: 474.1 },
  { adcode: 370000, name: '山东省', cx: 687.1, cy: 335.0 },
  { adcode: 410000, name: '河南省', cx: 625.6, cy: 375.8 },
  { adcode: 420000, name: '湖北省', cx: 607.4, cy: 422.3 },
  { adcode: 430000, name: '湖南省', cx: 599.9, cy: 474.2 },
  { adcode: 440000, name: '广东省', cx: 623.0, cy: 538.4 },
  { adcode: 450000, name: '广西壮族自治区', cx: 560.6, cy: 531.0 },
  { adcode: 460000, name: '海南省', cx: 573.5, cy: 598.3 },
  { adcode: 500000, name: '重庆市', cx: 548.3, cy: 436.7 },
  { adcode: 510000, name: '四川省', cx: 478.4, cy: 427.3 },
  { adcode: 520000, name: '贵州省', cx: 534.8, cy: 486.4 },
  { adcode: 530000, name: '云南省', cx: 462.1, cy: 513.6 },
  { adcode: 540000, name: '西藏自治区', cx: 285.6, cy: 413.3 },
  { adcode: 610000, name: '陕西省', cx: 561.8, cy: 353.5 },
  { adcode: 620000, name: '甘肃省', cx: 493.6, cy: 340.4 },
  { adcode: 630000, name: '青海省', cx: 388.8, cy: 345.9 },
  { adcode: 640000, name: '宁夏回族自治区', cx: 525.2, cy: 319.6 },
  { adcode: 650000, name: '新疆维吾尔自治区', cx: 244.0, cy: 248.5 },
  { adcode: 710000, name: '台湾省', cx: 724.6, cy: 532.3 },
  { adcode: 810000, name: '香港特别行政区', cx: 632.5, cy: 552.4 },
  { adcode: 820000, name: '澳门特别行政区', cx: 624.9, cy: 555.5 },
];
