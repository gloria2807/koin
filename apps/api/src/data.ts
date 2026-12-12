import type {Vehicle,Lead,NegotiationPolicy} from '@koin/contracts';
export const vehicles:Vehicle[]=[
{id:'veh-camry-22',make:'Toyota',model:'Camry',year:2022,trim:'XSE',price:18500000,currency:'NGN',minimumPrice:16800000,status:'available',mileageKm:28400,transmission:'Automatic',fuel:'Petrol',color:'Midnight Black',description:'Well-maintained 2022 Camry XSE with leather interior, reverse camera and full service history.',imageUrl:'https://images.unsplash.com/photo-1621007947382-bb3c3994e3fb?w=1200',features:['Leather interior','Reverse camera','Apple CarPlay','Full service history']},
{id:'veh-honda-21',make:'Honda',model:'Accord',year:2021,trim:'Touring',price:17200000,currency:'NGN',minimumPrice:15800000,status:'available',mileageKm:35100,transmission:'Automatic',fuel:'Petrol',color:'Pearl White',description:'Comfortable 2021 Honda Accord Touring with premium interior and driver assistance.',imageUrl:'https://images.unsplash.com/photo-1590362891991-f776e747a588?w=1200',features:['Sunroof','Adaptive cruise','Leather seats','Parking sensors']},
{id:'veh-lexus-20',make:'Lexus',model:'RX 350',year:2020,trim:'Luxury',price:26500000,currency:'NGN',minimumPrice:24700000,status:'available',mileageKm:42800,transmission:'Automatic',fuel:'Petrol',color:'Graphite Grey',description:'2020 Lexus RX 350 Luxury, spacious SUV with premium sound and service records.',imageUrl:'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?w=1200',features:['Premium audio','Panoramic roof','Parking assist','Leather interior']},
{id:'veh-benz-19',make:'Mercedes-Benz',model:'C300',year:2019,trim:'AMG Line',price:19800000,currency:'NGN',minimumPrice:18200000,status:'reserved',mileageKm:51200,transmission:'Automatic',fuel:'Petrol',color:'Obsidian Black',description:'2019 C300 AMG Line. Currently reserved pending inspection.',imageUrl:'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=1200',features:['AMG styling','Panoramic roof','Premium interior']}
];
export const policies:NegotiationPolicy[]=[
{vehicleId:'veh-camry-22',askingPrice:18500000,minimumPrice:16800000,autoAcceptAt:17500000,counterStep:100000,requiresApprovalBelow:16000000},
{vehicleId:'veh-honda-21',askingPrice:17200000,minimumPrice:15800000,autoAcceptAt:16400000,counterStep:100000,requiresApprovalBelow:15000000},
{vehicleId:'veh-lexus-20',askingPrice:26500000,minimumPrice:24700000,autoAcceptAt:25500000,counterStep:100000,requiresApprovalBelow:24000000}
];
export const leads:Lead[]=[
{id:'lead-001',name:'Tunde A.',phone:'+2348012345678',whatsapp:'+2348012345678',budget:18000000,interest:'2022 Toyota Camry XSE',stage:'qualified',source:'Phone call',lastContactAt:new Date(Date.now()-1000*60*24).toISOString(),notes:'Asked for exterior photos and inspection availability.'},
{id:'lead-002',name:'Amaka O.',phone:'+2348098765432',budget:17000000,interest:'Honda Accord',stage:'inspection',source:'WhatsApp',lastContactAt:new Date(Date.now()-1000*60*60*3).toISOString(),notes:'Requested Saturday inspection.'},
{id:'lead-003',name:'Chinedu E.',phone:'+2348034567890',budget:25000000,interest:'Lexus RX 350',stage:'new',source:'Phone call',lastContactAt:new Date(Date.now()-1000*60*60*8).toISOString(),notes:'Comparing SUV options.'}
];
