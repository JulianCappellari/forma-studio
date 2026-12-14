import { addDays, localClock, weekday } from '../public/calendar.mjs';

const people = [
  ['sofia', 'Sofía Martínez', 'Estilista senior', 'sage', ['corte', 'brushing', 'hidratacion', 'peinado']],
  ['valentina', 'Valentina Ruiz', 'Colorista', 'lilac', ['color', 'balayage', 'hidratacion', 'brushing']],
  ['mateo', 'Mateo Ríos', 'Estilista', 'sand', ['corte', 'barba', 'brushing', 'peinado']],
];

const services = [
  ['corte', 'Corte de diseño', 'cut', 'Consulta, lavado, corte personalizado y acabado.', 45, 18500],
  ['color', 'Color completo', 'color', 'Coloración global, lavado y acabado.', 90, 42000],
  ['hidratacion', 'Hidratación profunda', 'care', 'Tratamiento nutritivo y secado para recuperar suavidad.', 45, 24000],
  ['brushing', 'Brushing', 'style', 'Lavado y secado con cepillo para dar forma y movimiento.', 45, 14500],
  ['balayage', 'Balayage', 'color', 'Mechas a mano alzada con matización y acabado.', 150, 68000],
  ['barba', 'Perfilado de barba', 'cut', 'Definición, perfilado y terminación de barba.', 30, 12000],
  ['peinado', 'Peinado de ocasión', 'style', 'Peinado personalizado para tu evento.', 60, 28500],
];

const sample = [
  ['sofia', 'corte', 540, 'Camila Torres', 'confirmed', 'desk'],
  ['valentina', 'color', 570, 'Julieta Méndez', 'confirmed', 'online'],
  ['mateo', 'barba', 555, 'Facundo López', 'confirmed', 'desk'],
  ['sofia', 'brushing', 630, 'Lucía Herrera', 'confirmed', 'online'],
  ['mateo', 'corte', 645, 'Tomás García', 'pending', 'desk'],
  ['valentina', 'hidratacion', 690, 'Agustina Molina', 'confirmed', 'desk'],
  ['sofia', 'hidratacion', 735, 'Malena Castro', 'pending', 'desk'],
  ['mateo', 'peinado', 720, 'Delfina Núñez', 'confirmed', 'online'],
  ['valentina', 'balayage', 840, 'Clara Navarro', 'confirmed', 'online'],
  ['sofia', 'corte', 870, 'Emilia Sosa', 'confirmed', 'desk'],
  ['mateo', 'corte', 945, 'Bruno Acosta', 'confirmed', 'desk'],
  ['sofia', 'peinado', 1020, 'Paula Varela', 'pending', 'desk'],
];

export function seedDemo(db, now) {
  const timestamp = now.toISOString();
  const clock = localClock(now);
  const day = weekday(clock.day) === 0 ? addDays(clock.day, 1) : clock.day;
  const insertService = db.prepare('INSERT INTO services VALUES (?, ?, ?, ?, ?, ?, 1)');
  for (const service of services) insertService.run(...service);

  const insertStaff = db.prepare('INSERT INTO staff VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)');
  const connect = db.prepare('INSERT INTO staff_services VALUES (?, ?)');
  for (const [id, name, role, tone, serviceIds] of people) {
    insertStaff.run(id, name, role, tone, '[1,2,3,4,5,6]', 540, 1140, 780, 840);
    for (const service of serviceIds) connect.run(id, service);
  }

  const insertClient = db.prepare('INSERT INTO clients VALUES (?, ?, ?, ?, ?)');
  const insertAppointment = db.prepare(`INSERT INTO appointments
    (id, client_id, staff_id, service_id, service_name, category, service_price, day, start, end, status, source, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', ?)`);
  const nextDay = addDays(day, weekday(day) === 6 ? 2 : 1);
  for (const [index, [staff, serviceId, start, client, status, source]] of sample.entries()) {
    const [, name, category, , duration, price] = services.find(service => service[0] === serviceId);
    const demoStatus = index % 3 === 0 && day === clock.day && start + duration <= clock.minute ? 'completed' : status;
    const clientId = `demo-client-${index + 1}`;
    insertClient.run(clientId, client, `000000${String(index + 1).padStart(4, '0')}`, '', timestamp);
    insertAppointment.run(`demo-turn-${index + 1}`, clientId, staff, serviceId, name, category, price,
      day, start, start + duration, demoStatus, source, timestamp);
    if (index < 5) insertAppointment.run(`demo-next-${index + 1}`, clientId, staff, serviceId, name, category, price,
      nextDay, start, start + duration, 'confirmed', source, timestamp);
  }
}
