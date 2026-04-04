CREATE DATABASE IF NOT EXISTS sos_cms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sos_cms;

CREATE TABLE `activity_log` (
  `id` int(11) NOT NULL,
  `complaint_id` int(11) NOT NULL,
  `actor_id` int(11) NOT NULL,
  `action` varchar(100) NOT NULL,
  `note` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `activity_log`
--

INSERT INTO `activity_log` (`id`, `complaint_id`, `actor_id`, `action`, `note`, `created_at`) VALUES
(1, 5, 4, 'created', 'Complaint submitted.', '2026-03-09 16:19:49'),
(9, 5, 7, 'assigned', 'Assigned to jane mwangi.', '2026-03-09 21:15:27'),
(10, 5, 8, 'updated', 'Fields updated: status', '2026-03-09 21:19:57'),
(11, 5, 8, 'feedback_sent', 'no need to wory they are just health inspectors from the government', '2026-03-09 21:21:07'),
(21, 10, 4, 'created', 'Complaint submitted.', '2026-03-10 11:33:48'),
(22, 10, 7, 'assigned', 'Assigned to ashley kavinsky.', '2026-03-10 11:34:42'),
(23, 10, 7, 'assigned', 'Assigned to ashley kavinsky.', '2026-03-10 11:34:52'),
(24, 10, 6, 'feedback_sent', 'after cctv check it shows that the devices were left un attended but the staff took and place it on the Lost and find', '2026-03-10 11:41:26');

-- --------------------------------------------------------

--
-- Table structure for table `admin_audit_log`
--

CREATE TABLE `admin_audit_log` (
  `id` int(11) NOT NULL,
  `admin_id` int(11) NOT NULL,
  `action` varchar(60) NOT NULL,
  `note` text DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `admin_audit_log`
--

INSERT INTO `admin_audit_log` (`id`, `admin_id`, `action`, `note`, `created_at`) VALUES
(1, 7, 'user_deactivated', 'Deactivated user account: jane mwangi', '2026-03-16 20:20:46'),
(2, 7, 'user_deactivated', 'Deactivated user account: Celestine wambui', '2026-03-16 20:20:48'),
(3, 7, 'user_deactivated', 'Deactivated user account: Christabel ngatha', '2026-03-16 20:21:15'),
(4, 7, 'user_deactivated', 'Deactivated user account: ashley kavinsky', '2026-03-16 20:21:18'),
(5, 7, 'user_activated', 'Activated user account: ashley kavinsky', '2026-03-16 20:21:21'),
(6, 7, 'user_activated', 'Activated user account: jane mwangi', '2026-03-16 20:21:23'),
(7, 7, 'user_activated', 'Activated user account: Christabel ngatha', '2026-03-16 20:21:24'),
(8, 7, 'user_activated', 'Activated user account: Celestine wambui', '2026-03-16 20:21:27'),
(9, 7, 'user_created', 'Created agent account for makena josline (staffs@gmail.com)', '2026-03-16 20:25:47'),
(10, 7, 'user_deleted', 'Permanently deleted agent account: makena josline (staffs@gmail.com)', '2026-03-16 20:31:32'),
(11, 7, 'complaint_deleted', 'Deleted complaint CMP-0008: \"window panes broken\"', '2026-03-16 23:57:50');

-- --------------------------------------------------------

--
-- Table structure for table `categories`
--

CREATE TABLE `categories` (
  `id` int(11) NOT NULL,
  `name` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `categories`
--

INSERT INTO `categories` (`id`, `name`) VALUES
(5, 'Education'),
(3, 'Environment'),
(4, 'Health'),
(1, 'Infrastructure'),
(8, 'Other'),
(6, 'Security'),
(7, 'Transport'),
(2, 'Utilities');

-- --------------------------------------------------------

--
-- Table structure for table `complaints`
--

CREATE TABLE `complaints` (
  `id` int(11) NOT NULL,
  `ref_no` varchar(20) NOT NULL,
  `user_id` int(11) NOT NULL,
  `category_id` int(11) NOT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `priority` enum('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `status` enum('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
  `assigned_to` int(11) DEFAULT NULL,
  `feedback` text DEFAULT NULL,
  `rating` tinyint(4) DEFAULT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `complaints`
--

INSERT INTO `complaints` (`id`, `ref_no`, `user_id`, `category_id`, `title`, `description`, `priority`, `status`, `assigned_to`, `feedback`, `rating`, `created_at`, `updated_at`) VALUES
(5, 'CMP-0005', 4, 1, 'flooding in the hostels', 'there is no way one can enter in the hostels and personal effect are spoilt', 'high', 'resolved', 8, 'no need to wory they are just health inspectors from the government', 4, '2026-03-09 16:19:49', '2026-03-09 21:24:54'),
(10, 'CMP-0010', 4, 6, 'lost devices', 'in the ICT 1 lab aphone and a laptop went missing', 'medium', 'resolved', 6, 'after cctv check it shows that the devices were left un attended but the staff took and place it on the Lost and find', 5, '2026-03-10 11:33:48', '2026-03-10 11:42:55');

-- --------------------------------------------------------

--
-- Table structure for table `password_resets`
--

CREATE TABLE `password_resets` (
  `user_id` int(11) NOT NULL,
  `token` varchar(64) NOT NULL,
  `expires_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `password_resets`
--

INSERT INTO `password_resets` (`user_id`, `token`, `expires_at`) VALUES
(13, 'f3f5f5789ba057e8aa157d7803f358ce70ec47bf826965ef05457448f0d5c0a2', '2026-03-17 10:15:04');

-- --------------------------------------------------------

--
-- Table structure for table `users`
--

CREATE TABLE `users` (
  `id` int(11) NOT NULL,
  `full_name` varchar(120) NOT NULL,
  `email` varchar(180) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin','agent','user') NOT NULL DEFAULT 'user',
  `department` varchar(100) DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `avatar` varchar(10) DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `users`
--

INSERT INTO `users` (`id`, `full_name`, `email`, `password`, `role`, `department`, `phone`, `avatar`, `is_active`, `created_at`, `updated_at`) VALUES
(4, 'mike', 'example@gmail.com', '$2y$12$0nX/ibNNEXPCVlsKq7XHZereBJE6LJoA34yUsFdTEOu.6hoixVeMK', 'user', 'Information Technology', '072030000', 'M', 1, '2026-03-09 16:16:28', '2026-03-09 16:16:28'),
(6, 'ashley kavinsky', 'staff@gmail.com', '$2y$12$U.lAWbPabUPBOFLZLAKqGOekBtJPYJX2doSwu9Y4KHwnukogKaK9.', 'agent', 'security', '0721255000', 'AK', 1, '2026-03-09 20:02:31', '2026-03-16 20:21:21'),
(7, 'System Admin', 'admin@gmail.com', '$2y$12$FfzodLX.OXTc6rNZNRZJPuAzngT7d6E1IDh2y8qzEVNX/n6vxRo0y', 'admin', 'Administration', '+254700000001', 'SA', 1, '2026-03-09 21:09:50', '2026-03-09 21:09:50'),
(8, 'jane mwangi', 'jane@gmail.com', '$2y$12$1sYewGCzI66MgPudCzj94u1TX/cu/5m7xY8VPhh0olSrnZjoUIDsi', 'agent', 'infrastructure', '0720246000', 'JM', 1, '2026-03-09 21:14:44', '2026-03-16 20:21:23'),
(9, 'Christabel ngatha', 'you@gmail.com', '$2y$12$FOdDQ2MNpHZy3uEdCpsB0evIvPv8uTYH08ZijsDPijdxqcAqM347K', 'user', 'media', '072030020', 'CN', 1, '2026-03-09 22:57:44', '2026-03-16 20:21:24'),
(11, 'Celestine wambui', 'cel@gmail.com', '$2y$12$sl3.j2CDFLBG4q0OsbMfwuSrE06DNECHK81uC55i.BeKXNfs2Xehe', 'agent', 'utilities', '0721243000', 'CW', 1, '2026-03-10 00:30:57', '2026-03-16 20:21:26'),
(13, 'terry half', 'mmeek3892@gmail.com', '$2y$12$83WrWmiF9hzae4igvkhj0OKePs3wIYxVWwWv/5K3xD0h3xVeGkdEG', 'user', 'nairobi', '073130000', 'TH', 1, '2026-03-17 11:11:38', '2026-03-17 11:11:38');

--
-- Indexes for dumped tables
--

--
-- Indexes for table `activity_log`
--
ALTER TABLE `activity_log`
  ADD PRIMARY KEY (`id`),
  ADD KEY `complaint_id` (`complaint_id`),
  ADD KEY `actor_id` (`actor_id`);

--
-- Indexes for table `admin_audit_log`
--
ALTER TABLE `admin_audit_log`
  ADD PRIMARY KEY (`id`),
  ADD KEY `admin_id` (`admin_id`);

--
-- Indexes for table `categories`
--
ALTER TABLE `categories`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `name` (`name`);

--
-- Indexes for table `complaints`
--
ALTER TABLE `complaints`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `ref_no` (`ref_no`),
  ADD KEY `user_id` (`user_id`),
  ADD KEY `category_id` (`category_id`),
  ADD KEY `assigned_to` (`assigned_to`);

--
-- Indexes for table `password_resets`
--
ALTER TABLE `password_resets`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `token` (`token`);

--
-- Indexes for table `users`
--
ALTER TABLE `users`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `email` (`email`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `activity_log`
--
ALTER TABLE `activity_log`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=26;

--
-- AUTO_INCREMENT for table `admin_audit_log`
--
ALTER TABLE `admin_audit_log`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `categories`
--
ALTER TABLE `categories`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=9;

--
-- AUTO_INCREMENT for table `complaints`
--
ALTER TABLE `complaints`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=12;

--
-- AUTO_INCREMENT for table `users`
--
ALTER TABLE `users`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=14;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `activity_log`
--
ALTER TABLE `activity_log`
  ADD CONSTRAINT `activity_log_ibfk_1` FOREIGN KEY (`complaint_id`) REFERENCES `complaints` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `activity_log_ibfk_2` FOREIGN KEY (`actor_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `admin_audit_log`
--
ALTER TABLE `admin_audit_log`
  ADD CONSTRAINT `admin_audit_log_ibfk_1` FOREIGN KEY (`admin_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;

--
-- Constraints for table `complaints`
--
ALTER TABLE `complaints`
  ADD CONSTRAINT `complaints_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  ADD CONSTRAINT `complaints_ibfk_2` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`),
  ADD CONSTRAINT `complaints_ibfk_3` FOREIGN KEY (`assigned_to`) REFERENCES `users` (`id`) ON DELETE SET NULL;

--
-- Constraints for table `password_resets`
--
ALTER TABLE `password_resets`
  ADD CONSTRAINT `password_resets_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
