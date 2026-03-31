import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiService } from '../services/api';
import type { RoundResponse, RoundWithResultsResponse } from '../types/api';
import gussReady from '../assets/guss_ready.png';
import gussStop from '../assets/guss_stop.png';
import gussTapped from '../assets/guss_tapped.png';
import './RoundPage.css';

const RoundPage: React.FC = () => {
  const { uuid } = useParams<{ uuid: string }>();
  const navigate = useNavigate();
  const [roundData, setRoundData] = useState<RoundResponse | RoundWithResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [isTapping, setIsTapping] = useState(false);
  const [tapCount, setTapCount] = useState(0);
  const wasActiveRef = useRef(false);

  const fetchRoundData = async () => {
    if (!uuid) return;

    try {
      setLoading(true);
      const data = await apiService.getRound(uuid);
      setRoundData(data);
      setTapCount(data.currentUserScore ?? 0);
    } catch (err) {
      setError('Ошибка загрузки данных раунда');
      console.error('Error fetching round data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Секундный таймер + обнаружение перехода active→finished
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setCurrentTime(now);

      if (roundData) {
        const endTime = new Date(roundData.round.end_datetime);
        const startTime = new Date(roundData.round.start_datetime);
        const isActive = now >= startTime && now <= endTime;
        const isFinished = now > endTime;

        if (wasActiveRef.current && isFinished) {
          fetchRoundData();
        }

        wasActiveRef.current = isActive;
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [roundData]);

  // Загружаем данные раунда
  useEffect(() => {
    fetchRoundData();
  }, [uuid]);

  // Обработчик тапа
  const handleTap = async () => {
    if (!roundData || isTapping || !uuid) return;

    try {
      setIsTapping(true);
      const response = await apiService.tap(uuid);
      setTapCount(response.score);
    } catch (err) {
      console.error('Error performing tap:', err);
    } finally {
      setTimeout(() => setIsTapping(false), 100);
    }
  };

  const handleMouseDown = () => {
    if (!roundData || isTapping) return;
    setIsTapping(true);
  };

  const handleMouseUp = () => {
    setIsTapping(false);
  };

  const handleMouseLeave = () => {
    setIsTapping(false);
  };

  if (loading) {
    return (
      <div className="round-page">
        <div className="loading">Загрузка...</div>
      </div>
    );
  }

  if (error || !roundData) {
    return (
      <div className="round-page">
        <div className="error">{error || 'Раунд не найден'}</div>
        <button onClick={() => navigate('/')} className="back-button">
          Вернуться к списку раундов
        </button>
      </div>
    );
  }

  const { round } = roundData;
  const startTime = new Date(round.start_datetime);
  const endTime = new Date(round.end_datetime);

  const isBeforeStart = currentTime < startTime;
  const isActive = currentTime >= startTime && currentTime <= endTime;
  const isFinished = currentTime > endTime;

  const getTimeUntilStart = () => {
    const diff = startTime.getTime() - currentTime.getTime();
    if (diff <= 0) return '00:00:00';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const getTimeUntilEnd = () => {
    const diff = endTime.getTime() - currentTime.getTime();
    if (diff <= 0) return '00:00:00';
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const getCurrentImage = () => {
    if (isTapping) return gussTapped;
    if (isActive) return gussReady;
    return gussStop;
  };

  const formatDateTime = (date: Date) => {
    return date.toLocaleString('ru-RU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  return (
    <div className="round-page">
      <div className="round-header">
        <button onClick={() => navigate('/')} className="back-button">
          ← Вернуться к списку раундов
        </button>
        <h1>Раунд {round.uuid.slice(0, 8)}</h1>
      </div>

      <div className="round-info">
        <div className="round-details">
          <div className="detail-item">
            <span className="label">Начало:</span>
            <span className="value">{formatDateTime(startTime)}</span>
          </div>
          <div className="detail-item">
            <span className="label">Окончание:</span>
            <span className="value">{formatDateTime(endTime)}</span>
          </div>
          <div className="detail-item">
            <span className="label">Статус:</span>
            <span className={`status ${isActive ? 'active' : isFinished ? 'finished' : 'waiting'}`}>
              {isBeforeStart ? 'Ожидание' : isActive ? 'Активен' : 'Завершен'}
            </span>
          </div>
        </div>

        {isBeforeStart && (
          <div className="countdown">
            <h2>До начала раунда:</h2>
            <div className="countdown-timer">{getTimeUntilStart()}</div>
          </div>
        )}

        {isActive && (
          <div className="active-round">
            <h2>Раунд активен!</h2>
            <div className="time-remaining">
              Осталось времени: {getTimeUntilEnd()}
            </div>
          </div>
        )}

        {!isFinished && (
          <div className="score-section">
            <h3>Мои очки: {tapCount}</h3>
          </div>
        )}

        {isFinished && 'totalScore' in roundData && roundData.totalScore !== undefined && (
          <div className="round-results">
            <h2>Результаты раунда</h2>
            <div className="results-grid">
              <div className="result-item">
                <span className="result-label">Всего:</span>
                <span className="result-value">{roundData.totalScore}</span>
              </div>
              {roundData.bestPlayer && (
                <div className="result-item">
                  <span className="result-label">Победитель — {roundData.bestPlayer.username}:</span>
                  <span className="result-value">{roundData.bestPlayer.score}</span>
                </div>
              )}
              <div className="result-item">
                <span className="result-label">Мои очки:</span>
                <span className="result-value">{roundData.currentUserScore ?? tapCount}</span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="guss-container">
        <img
          src={getCurrentImage()}
          alt="Guss"
          className={`guss-image ${isActive ? 'clickable' : ''} ${isTapping ? 'tapping' : ''}`}
          onClick={isActive ? handleTap : undefined}
          onMouseDown={isActive ? handleMouseDown : undefined}
          onMouseUp={isActive ? handleMouseUp : undefined}
          onMouseLeave={isActive ? handleMouseLeave : undefined}
          draggable={false}
        />
        {isActive && (
          <div className="tap-instruction">
            Кликайте на Гуса для набора очков!
          </div>
        )}
      </div>
    </div>
  );
};

export default RoundPage;
