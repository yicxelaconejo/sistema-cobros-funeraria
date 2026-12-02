/**
 * Calcula la distancia en kilómetros entre dos puntos geográficos usando Haversine.
 */
export const calcularDistanciaKm = (lat1, lon1, lat2, lon2) => {
  const radioTierraKm = 6371;
  const dLat = ((Number(lat2) - Number(lat1)) * Math.PI) / 180;
  const dLon = ((Number(lon2) - Number(lon1)) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((Number(lat1) * Math.PI) / 180) *
      Math.cos((Number(lat2) * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((radioTierraKm * c).toFixed(2));
};

/**
 * Optimiza el orden de visitas partiendo de un punto de origen:
 * 1) Heurística de vecino más cercano.
 * 2) Mejora local 2-opt para reducir cruces y distancia total.
 */
export const optimizarRutaCobro = (origen, titularesConDeuda) => {
  if (!Array.isArray(titularesConDeuda) || titularesConDeuda.length === 0) {
    return {
      titulares: [],
      distanciaTotal: 0,
      tiempoEstimado: 0
    };
  }

  const pendientes = [...titularesConDeuda];
  const ordenados = [];
  let puntoActual = {
    latitud: Number(origen.latitud),
    longitud: Number(origen.longitud)
  };

  while (pendientes.length > 0) {
    let indiceMasCercano = 0;
    let menorDistancia = Infinity;

    for (let i = 0; i < pendientes.length; i++) {
      const dist = calcularDistanciaKm(
        puntoActual.latitud,
        puntoActual.longitud,
        pendientes[i].latitud,
        pendientes[i].longitud
      );

      if (dist < menorDistancia) {
        menorDistancia = dist;
        indiceMasCercano = i;
      }
    }

    const siguiente = pendientes.splice(indiceMasCercano, 1)[0];
    ordenados.push(siguiente);
    puntoActual = {
      latitud: Number(siguiente.latitud),
      longitud: Number(siguiente.longitud)
    };
  }

  // Refinamiento 2-opt
  let huboMejora = true;
  while (huboMejora && ordenados.length > 3) {
    huboMejora = false;

    for (let i = 0; i < ordenados.length - 1; i++) {
      for (let k = i + 1; k < ordenados.length; k++) {
        const previo = i === 0 ? origen : ordenados[i - 1];
        const actualI = ordenados[i];
        const actualK = ordenados[k];
        const siguiente = k + 1 < ordenados.length ? ordenados[k + 1] : null;

        const distanciaActual =
          calcularDistanciaKm(previo.latitud, previo.longitud, actualI.latitud, actualI.longitud) +
          (siguiente
            ? calcularDistanciaKm(actualK.latitud, actualK.longitud, siguiente.latitud, siguiente.longitud)
            : 0);

        const distanciaNueva =
          calcularDistanciaKm(previo.latitud, previo.longitud, actualK.latitud, actualK.longitud) +
          (siguiente
            ? calcularDistanciaKm(actualI.latitud, actualI.longitud, siguiente.latitud, siguiente.longitud)
            : 0);

        if (distanciaNueva < distanciaActual - 0.01) {
          const invertido = ordenados.slice(i, k + 1).reverse();
          ordenados.splice(i, k - i + 1, ...invertido);
          huboMejora = true;
        }
      }
    }
  }

  let distanciaTotal = 0;
  let anterior = origen;

  const paradasOptimizadas = ordenados.map((titular, index) => {
    const tramoKm = calcularDistanciaKm(
      anterior.latitud,
      anterior.longitud,
      titular.latitud,
      titular.longitud
    );
    distanciaTotal += tramoKm;
    anterior = titular;

    return {
      titular: titular._id,
      ordenVisita: index + 1,
      distanciaDesdeAnteriorKm: tramoKm,
      visitado: false,
      montoPendiente: Number(titular.montoPendiente || 0)
    };
  });

  // Estimación de tiempo (minutos): velocidad promedio 25 km/h + 8 min por visita
  const minutosViaje = (distanciaTotal / 25) * 60;
  const minutosVisitas = paradasOptimizadas.length * 8;
  const tiempoEstimado = Math.max(1, Math.round(minutosViaje + minutosVisitas));

  return {
    titulares: paradasOptimizadas,
    distanciaTotal: Number(distanciaTotal.toFixed(2)),
    tiempoEstimado
  };
};