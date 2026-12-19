// 每一題的情境：狀況發生在幾點、哪個房間，阿嬤那時在做什麼。只影響 3D 畫面，不影響分數。
// spot：機甲停的位置；grandma：{ pose: Idle|Walk|Sit|Lie|Fallen|FallenSit, at: 房子裡的定位點 }；where：機甲出發時說的話
const AT = {
  kitchen: { spot: 'Spot_kitchen', grandma: { pose: 'Sit', at: 'Seat_Dining' }, where: '去廚房看看' },
  living: { spot: 'Spot_living', grandma: { pose: 'Sit', at: 'Seat_Sofa' }, where: '去客廳看看' },
  bedroom: { spot: 'Spot_bedroom', grandma: { pose: 'Lie', at: 'Bed_Top' }, where: '去臥室看看' },
};
// 題目 1「吃藥時間」：早餐、午餐在廚房，上午、下午在客廳，午睡在臥室
const T1_HOURS = { 7: 'kitchen', 8: 'living', 9: 'living', 10: 'bedroom', 11: 'kitchen', 12: 'kitchen', 13: 'bedroom', 14: 'living', 15: 'living', 16: 'kitchen' };
export const SCENES = {
  t1: hour => AT[T1_HOURS[hour] || 'living'],
};
