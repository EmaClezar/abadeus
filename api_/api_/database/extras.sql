-- Complemento ao SGEC_banco.sql (apenas ADICIONA; não altera nada do script original).
-- Guarda o check-in / check-out da recepção para reservas APROVADAS.
SET search_path TO sgec, public;

CREATE TABLE IF NOT EXISTS checkins (
    reserva_id      INTEGER PRIMARY KEY REFERENCES reservas(id) ON DELETE CASCADE,
    checkin_em      TIMESTAMP,
    checkout_em     TIMESTAMP,
    registrado_por  INTEGER REFERENCES usuarios(id)
);
