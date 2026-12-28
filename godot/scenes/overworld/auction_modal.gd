class_name AuctionModal
extends WorldLedger

var sale: Dictionary
var page := 0

func setup(scene: OverworldScene, town: String) -> void:
	attach(scene,town)
	rebuild()

func _switch(i: int) -> void:
	page = i
	rebuild()

func rebuild() -> void:
	var previous := int(sale.get("currentLot",-1))
	sale = w.auctions[E.auction_key(w,town_id)]
	if previous>=0 and sale.currentLot>previous: AudioDirector.play_sfx("gavel")
	var town := DataDB.world_town(town_id)
	shell("山海拍卖行","%s　·　第 %d 年 %d 月　·　%s"%[town.name,w.year,w.month,"已结清" if sale.settled else "本季专场"],"合卷暂停并保留出价　·　提前离场或跨季时统一结算")
	for i in 3:
		button(frame,Rect2(70+i*207,148,190,57),["竞拍","寄售托管","结算回执"][i],_switch.bind(i),"primary" if page==i else "secondary")
	button(frame,Rect2(1250,148,194,57),"返回城镇",view.open_town.bind(town_id))
	var leave := button(frame,Rect2(1454,148,223,57),"提前离场结算",offer.bind("settle",{},"结束本季竞拍，结算领价与所有寄售品"),"primary")
	leave.disabled = sale.settled
	if page==0: _lots()
	elif page==1: _escrow()
	else: _receipts()

func _lots() -> void:
	var index := int(sale.currentLot)
	for i in sale.lots.size():
		var item: Dictionary = sale.lots[i]
		var x: int = 69+i*326
		var active: bool = i==index
		InkTheme.lacquer(frame,Rect2(x,231,307,392),JADE if active else Color("3A3328"))
		InkTheme.texture_at(frame,Rect2(x+20,248,267,267),InkTheme.fitting(1)).modulate = Color("c99e525c")
		illustrate(frame,Vector2(x+154,379),item.kind,item.id)
		label(Rect2(x,504,307,56),E.item_name(item.kind,item.id),29,GOLD,"brush")
		var state := "第 %d 拍　·　估 %d 丹"%[i+1,item.estimate]
		if i<index: state = "已成交 · "+("你" if item.buyer=="player" else item.buyer) if item.buyer else "流拍"
		label(Rect2(x,558,307,46),state,20,PAPER)
		if active: InkTheme.label_at(InkTheme.lacquer(frame,Rect2(x+7,237,84,40),RED,false),Rect2(0,0,84,40),"竞价中",18)
	if index>=sale.lots.size():
		label(Rect2(90,650,1580,110),"本季拍品已尽，寄售与成交记录可在上方查看。",30,JADE)
		return
	var who: String = "你" if sale.highestBidder=="player" else sale.highestBidder
	label(Rect2(83,644,780,63),"第 %d 拍　·　%s"%[index+1,"%s 领价 %d 丹"%[who,sale.highestBid] if who else "尚未有人出价"],32,RED,"brush",true)
	var bidders := []
	for npc in sale.bidders: bidders.append("%s　%d 丹"%[npc.name,npc.budget])
	label(Rect2(84,715,850,58),"同席　·　"+"　　 ".join(bidders),21,JADE,"serif",true)
	var bid := button(frame,Rect2(1010,666,326,86),"出价　%d 妖丹"%E.next_bid(sale),offer.bind("bid",{},"领价 %d 妖丹，落槌时扣款"%E.next_bid(sale)),"primary",27)
	bid.disabled = sale.highestBidder=="player"
	var text := "请同席竞价" if sale.highestBidder in ["player",""] else "让拍 · 落槌"
	button(frame,Rect2(1360,666,295,86),text,offer.bind("pass",{},text), "secondary",24)

func _escrow() -> void:
	label(Rect2(78,240,756,59),"背包珍品　·　寄售后不可再装备或卖出",24,JADE)
	label(Rect2(914,240,714,59),"托管中　·　成交收一成，流拍原物退回",24,RED)
	var bag := list_at(Rect2(100,321,726,458))
	var held := list_at(Rect2(914,321,726,458))
	for kind in ["parts","relics"]:
		for id in w.bag[kind]:
			if kind=="parts" and DataDB.parts[id].tier!="rare": continue
			var title := "寄售　"+E.item_name(kind,id)+"　·　估 %d 丹"%E.item_price(kind,id)
			var b := button(bag,Rect2(),title,offer.bind("consign",{"kind":kind,"id":id},title))
			b.custom_minimum_size.y = 63
			b.disabled = sale.settled
	for item in sale.consignments:
		var l := InkTheme.label_at(held,Rect2(),E.item_name(item.kind,item.id)+"　·　估 %d 丹"%item.estimate,22,INK)
		l.custom_minimum_size.y = 59
	if not bag.get_child_count(): InkTheme.label_at(bag,Rect2(),"背包中暂无珍稀部位或法宝",22,INK)
	if not held.get_child_count(): InkTheme.label_at(held,Rect2(),"本季暂无托管物",22,INK)

func _receipts() -> void:
	var rows := list_at(Rect2(125,256,1490,521))
	for r in w.get("receipts",[]):
		if r.townId!=town_id: continue
		var l := InkTheme.label_at(rows,Rect2(),r.seasonKey+"　 ·　 "+r.text,24,JADE)
		l.custom_minimum_size.y = 62
	if not rows.get_child_count(): InkTheme.label_at(rows,Rect2(),"尚无成交回执",26,INK)
